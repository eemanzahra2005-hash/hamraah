// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { Repository } from 'typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import { PaymentStatus, RequestStatus, Role } from '../common/enums';
import { PartnersService } from '../partners/partners.service';
import { PaymentsService } from '../payments/payments.service';
import { ProvidersService } from '../providers/providers.service';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { viewerOf } from '../requests/request-view';
import { InvoiceData, invoiceNumber, renderInvoicePdf } from './invoice-pdf';
import { INVOICES_DIR } from './invoices.constants';

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);

  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    private readonly paymentsService: PaymentsService,
    private readonly providersService: ProvidersService,
    private readonly partnersService: PartnersService, // Day 11
  ) {
    // Created once when the app starts (like the uploads folder, Day 3)
    fs.mkdirSync(INVOICES_DIR, { recursive: true });
  }

  // ---------- GET /api/requests/:id/invoice ----------

  // The customer, the assigned provider, an admin or (Day 11) the partner
  // of that provider: the pump / workshop needs its jobs' invoices for its
  // own books. The partner's copy has the customer's NAME only: the phone
  // and email stay private (the same rule as GET /requests/:id).
  // Any other partner gets 403 from viewerOf (not their rider's job).
  async getInvoice(user: AuthUser, requestId: string) {
    const request = await this.requestsRepo.findOne({
      where: { id: requestId },
      relations: {
        customer: true,
        vehicle: { spec: true },
        serviceType: true,
        provider: { user: true },
        partner: true,
      },
    });
    if (!request) throw new NotFoundException('Request not found');

    const mine =
      user.role === Role.PROVIDER
        ? { providerId: (await this.providersService.findByUser(user.id))?.id }
        : user.role === Role.PARTNER
          ? { partnerId: (await this.partnersService.findByOwner(user.id))?.id }
          : {};
    const viewer = viewerOf(request, user, mine);
    if (!viewer) {
      throw new ForbiddenException(
        "Only the request's customer, its provider, that provider's partner or an admin can download the invoice",
      );
    }
    const hideContact = viewer === 'PARTNER';
    if (request.status !== RequestStatus.COMPLETED || !request.completedAt) {
      throw new ConflictException(
        `An invoice is made once the request is COMPLETED (it is ${request.status})`,
      );
    }
    // Always set once COMPLETED (a provider accepted it)
    const provider = request.provider!;

    // Same numbers as GET /api/payments/requests/:id (one source of truth)
    const { summary, payments } = await this.paymentsService.summaryFor(
      request.id,
    );
    const number = invoiceNumber(request.id, request.completedAt);
    const spec = request.vehicle.spec;
    const data: InvoiceData = {
      invoiceNumber: number,
      issuedAt: new Date(),
      requestId: request.id,
      service: request.serviceType.name,
      address: request.address,
      completedAt: request.completedAt,
      customer: {
        name: request.customer.name,
        phone: hideContact ? null : request.customer.phone,
        email: hideContact ? null : request.customer.email,
      },
      vehicle: {
        description: `${spec.make} ${spec.model} (${request.vehicle.colour}, ${spec.fuelType})`,
        plateNumber: request.vehicle.plateNumber,
      },
      provider: {
        name: provider.user.name,
        phone: provider.user.phone,
        vehicleType: provider.vehicleType,
      },
      partner: request.partner
        ? {
            businessName: request.partner.businessName,
            area: request.partner.area,
            address: request.partner.address,
          }
        : null,
      lines: (request.priceBreakdown ?? []).map((line) => ({
        label: line.label,
        amount: line.amount,
      })),
      total: summary.totalPrice,
      // Oldest first on paper (the API lists newest first). A FAILED
      // attempt (declined card) moved no money, so it is not on the invoice;
      // GET /api/payments/requests/:id still shows it.
      payments: payments
        .filter((p) => p.status !== PaymentStatus.FAILED)
        .reverse(),
      paid: summary.paid,
      refunded: summary.refunded,
      amountDue: summary.amountDue,
    };
    const pdf = await renderInvoicePdf(data);

    // Keep a copy on disk. The same number overwrites the old copy, so the
    // folder always has the latest version (e.g. after the last payment).
    // A full disk must not stop the customer from getting the PDF, so a
    // failed write is logged, not thrown.
    // Day 11: the partner's copy (no customer contact) is NOT saved, so the
    // file on disk is always the full invoice.
    const fileName = `${number}.pdf`;
    if (!hideContact) {
      try {
        await fs.promises.writeFile(path.join(INVOICES_DIR, fileName), pdf);
      } catch (error) {
        this.logger.warn(
          `Could not save a copy of ${fileName}: ${(error as Error).message}`,
        );
      }
    }
    return { fileName, pdf };
  }
}
