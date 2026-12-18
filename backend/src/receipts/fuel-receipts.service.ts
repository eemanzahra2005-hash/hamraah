// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import {
  NotificationType,
  ReceiptCheckStatus,
  RequestStatus,
  Role,
  ServiceCode,
} from '../common/enums';
import { NotificationsService } from '../notifications/notifications.service';
import { Partner } from '../partners/entities/partner.entity';
import { ProvidersService } from '../providers/providers.service';
import {
  ReceiptCheck,
  ServiceRequest,
} from '../requests/entities/service-request.entity';
import { toReceiptCheckView } from '../requests/request-view';
import { UploadsService } from '../uploads/uploads.service';
import { ReviewReceiptDto } from './dto/review-receipt.dto';
import { OCR_SERVICE } from './ocr.constants';
import type { OcrService, ReceiptReading } from './ocr-service.interface';
import {
  compareReceipt,
  expectedFromRequest,
  RECEIPT_TOLERANCE_PERCENT,
} from './receipt-check';

const shortId = (id: string) => id.slice(0, 8).toUpperCase();

const NOTHING_READ: ReceiptReading = {
  litres: null,
  amount: null,
  text: '',
  confidence: null,
};

const RESULT_MESSAGE: Record<ReceiptCheckStatus, string> = {
  [ReceiptCheckStatus.MATCH]:
    'Receipt matches the order (within 5%). Thank you!',
  [ReceiptCheckStatus.MISMATCH]:
    'Receipt does NOT match the order. The partner pump and the admin have been told.',
  [ReceiptCheckStatus.UNREADABLE]:
    'The receipt could not be read clearly. An admin will check the photo, or you can upload a clearer photo.',
};

@Injectable()
export class FuelReceiptsService {
  private readonly logger = new Logger(FuelReceiptsService.name);

  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    @InjectRepository(Partner)
    private readonly partnersRepo: Repository<Partner>,
    private readonly dataSource: DataSource,
    private readonly providersService: ProvidersService,
    private readonly uploadsService: UploadsService,
    private readonly notificationsService: NotificationsService,
    // The interface, injected through its token (swap Tesseract in one place)
    @Inject(OCR_SERVICE) private readonly ocr: OcrService,
  ) {}

  // ---------- POST /api/requests/:id/fuel-receipt ----------
  // (PROVIDER who delivered it, or, Day 9, the CUSTOMER who ordered it)

  async upload(user: AuthUser, requestId: string, file: Express.Multer.File) {
    const request = await this.requestsRepo.findOne({
      where: { id: requestId },
      relations: { serviceType: true },
    });
    if (!request) throw new NotFoundException('Request not found');
    await this.assertMayUpload(user, request);
    this.assertCanUpload(request, request.receiptCheck);

    // 1. Save the photo (the admin may need to look at it later)
    const imageUrl = await this.uploadsService.saveDocument(file, 'receipt');

    // 2. OCR OUTSIDE any transaction: it takes about a second and must not
    //    hold a lock on the request while it runs. If Tesseract fails, the
    //    receipt simply becomes UNREADABLE (an admin checks it by hand).
    let reading = NOTHING_READ;
    try {
      reading = await this.ocr.readReceipt(file.buffer);
    } catch (error) {
      this.logger.warn(
        `OCR failed for request ${requestId}: ${(error as Error).message}`,
      );
    }

    // 3. Compare with the order (5% tolerance)
    const expected = expectedFromRequest(
      request.details,
      request.priceBreakdown,
    );
    const { status, notes } = compareReceipt(reading, expected);
    const check: ReceiptCheck = {
      status,
      litresRead: reading.litres,
      amountRead: reading.amount,
      expectedLitres: expected.litres,
      expectedAmount: expected.amount,
      tolerancePercent: RECEIPT_TOLERANCE_PERCENT,
      notes,
      imageUrl,
      ocrConfidence: reading.confidence,
      ocrText: reading.text.trim().slice(0, 500),
      checkedAt: new Date().toISOString(),
    };

    // 4. Save it with the request row LOCKED, checking the rule again: two
    //    uploads at the same time must not both win. If saving fails, the
    //    new photo is deleted (no orphan files, like Day 3 documents).
    let replacedImage: string | null = null;
    try {
      await this.dataSource.transaction(async (manager) => {
        const locked = await manager.findOne(ServiceRequest, {
          where: { id: requestId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!locked) throw new NotFoundException('Request not found');
        this.assertCanUpload(request, locked.receiptCheck);
        replacedImage = locked.receiptCheck?.imageUrl ?? null;
        locked.receiptCheck = check;
        await manager.save(locked);
      });
    } catch (error) {
      await this.uploadsService.deleteDocument(imageUrl);
      throw error;
    }
    await this.uploadsService.deleteDocument(replacedImage); // old UNREADABLE photo

    // 5. After COMMIT: tell the people who must act
    await this.announce(request, check);
    return {
      requestId,
      message: RESULT_MESSAGE[check.status],
      receiptCheck: toReceiptCheckView(
        check,
        user.role === Role.CUSTOMER ? 'CUSTOMER' : 'PROVIDER',
      ),
    };
  }

  // ---------- PATCH /api/admin/requests/:id/receipt-check (ADMIN) ----------

  // An UNREADABLE receipt is decided by a person who looks at the photo
  async review(admin: AuthUser, requestId: string, dto: ReviewReceiptDto) {
    const { request, check } = await this.dataSource.transaction(
      async (manager) => {
        const locked = await manager.findOne(ServiceRequest, {
          where: { id: requestId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!locked) throw new NotFoundException('Request not found');
        const current = locked.receiptCheck;
        if (!current) {
          throw new ConflictException(
            'No fuel receipt has been uploaded for this request yet',
          );
        }
        if (current.status !== ReceiptCheckStatus.UNREADABLE) {
          throw new ConflictException(
            `Only an UNREADABLE receipt is reviewed by hand (this one is ${current.status})`,
          );
        }
        const reviewed: ReceiptCheck = {
          ...current,
          status: dto.status,
          litresRead: dto.litresRead ?? current.litresRead,
          amountRead: dto.amountRead ?? current.amountRead,
          review: {
            status: dto.status,
            note: dto.note,
            byId: admin.id,
            byName: admin.name,
            at: new Date().toISOString(),
          },
        };
        locked.receiptCheck = reviewed;
        await manager.save(locked);
        return { request: locked, check: reviewed };
      },
    );
    if (check.status === ReceiptCheckStatus.MISMATCH) {
      await this.notifyPartner(request, {
        title: `Fuel receipt mismatch (checked by admin): request ${shortId(request.id)}`,
        body: dto.note,
        check,
      });
    }
    return {
      requestId,
      receiptCheck: toReceiptCheckView(check, 'ADMIN'),
    };
  }

  // ---------- Helpers ----------

  // Day 9: who may upload. The customer of THIS request, or the provider
  // who delivered it. Anyone else (another customer, another rider) = 403.
  private async assertMayUpload(user: AuthUser, request: ServiceRequest) {
    if (user.role === Role.CUSTOMER) {
      if (request.customerId === user.id) return;
      throw new ForbiddenException(
        'You can only upload the receipt of your own fuel request',
      );
    }
    const provider = await this.providersService.findByUser(user.id);
    if (!provider || request.providerId !== provider.id) {
      throw new ForbiddenException(
        'Only the provider who delivered this fuel can upload its receipt',
      );
    }
  }

  // Business rules for an upload (checked before the OCR and again inside
  // the transaction):
  // - FUEL requests only (other services have no pump receipt)
  // - after COMPLETED, because litresDelivered is only known then
  // - once, unless the last photo was UNREADABLE (then a clearer photo may
  //   be sent). A MATCH or MISMATCH cannot be "fixed" by a new photo.
  private assertCanUpload(
    request: ServiceRequest,
    existing: ReceiptCheck | null,
  ) {
    if (request.serviceType.code !== ServiceCode.FUEL) {
      throw new BadRequestException(
        'Fuel receipts can only be uploaded for FUEL requests',
      );
    }
    if (request.status !== RequestStatus.COMPLETED) {
      throw new ConflictException(
        `Upload the receipt after completing the job (the request is ${request.status}); the litres delivered are needed for the check`,
      );
    }
    if (existing && existing.status !== ReceiptCheckStatus.UNREADABLE) {
      throw new ConflictException(
        `This receipt was already checked (${existing.status}). Only an UNREADABLE receipt can be uploaded again.`,
      );
    }
  }

  private async announce(request: ServiceRequest, check: ReceiptCheck) {
    const data = {
      requestId: request.id,
      status: check.status,
      litresRead: check.litresRead,
      amountRead: check.amountRead,
      expectedLitres: check.expectedLitres,
      expectedAmount: check.expectedAmount,
    };
    if (check.status === ReceiptCheckStatus.MISMATCH) {
      const title = `Fuel receipt mismatch: request ${shortId(request.id)}`;
      const body = `${check.notes.join('. ')}.`;
      await this.notifyPartner(request, { title, body, check });
      await this.notificationsService.notifyAdmins({
        type: NotificationType.RECEIPT_MISMATCH,
        title,
        body: `${body} See GET /api/admin/requests?receipt=MISMATCH.`,
        data,
      });
    } else if (check.status === ReceiptCheckStatus.UNREADABLE) {
      await this.notificationsService.notifyAdmins({
        type: NotificationType.RECEIPT_UNREADABLE,
        title: `Fuel receipt needs a manual check: request ${shortId(request.id)}`,
        body: `${check.notes.join('. ')}. Look at the photo and decide with PATCH /api/admin/requests/${request.id}/receipt-check.`,
        data: { ...data, imageUrl: check.imageUrl },
      });
    }
  }

  // The owner of the pump that supplied the fuel
  private async notifyPartner(
    request: ServiceRequest,
    message: { title: string; body: string; check: ReceiptCheck },
  ) {
    if (!request.partnerId) return;
    const partner = await this.partnersRepo.findOne({
      where: { id: request.partnerId },
      relations: { owner: true },
      select: { id: true, owner: { id: true } },
    });
    if (!partner) return;
    await this.notificationsService.notify([partner.owner.id], {
      type: NotificationType.RECEIPT_MISMATCH,
      title: message.title,
      body: message.body,
      data: {
        requestId: request.id,
        litresRead: message.check.litresRead,
        amountRead: message.check.amountRead,
        expectedLitres: message.check.expectedLitres,
        expectedAmount: message.check.expectedAmount,
      },
    });
  }
}
