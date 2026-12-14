// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import {
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  RequestStatus,
  Role,
  WalletTransactionType,
} from '../common/enums';
import { addMoney, formatPkr } from '../common/money';
import type { PaymentEvent } from '../notifications/live-updates.service';
import { LiveUpdatesService } from '../notifications/live-updates.service';
import { PartnersService } from '../partners/partners.service';
import { ProvidersService } from '../providers/providers.service';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { viewerOf } from '../requests/request-view';
import { PayDto } from './dto/payment-method.dto';
import { EarningsService } from './earnings.service';
import { Payment } from './entities/payment.entity';
import { PAYMENT_GATEWAY } from './gateway/payment-gateway.constants';
import {
  type ChargeResult,
  type GatewayMethod,
  isGatewayMethod,
  type PaymentGateway,
} from './gateway/payment-gateway.interface';
import { PaymentRequiredException } from './payment-required.exception';
import {
  duePayment,
  fuelAdjustmentAtCompletion,
  fuelCostOf,
  fuelPrepayReady,
  isFullyPaid,
  netAmount,
  paymentSummary,
  RequestForPayment,
} from './payment-rules';
import { WalletService } from './wallet.service';

const PAYMENT_FOR: Record<PaymentType, string> = {
  [PaymentType.FUEL_PREPAY]: 'Fuel',
  [PaymentType.SERVICE]: 'Service',
};

// "1b9d6bcd-..." -> "1B9D6BCD": short request number for messages
const shortId = (id: string) => id.slice(0, 8).toUpperCase();

export function toPaymentView(payment: Payment) {
  return {
    id: payment.id,
    type: payment.type,
    method: payment.method,
    status: payment.status,
    amount: payment.amount,
    refundedAmount: payment.refundedAmount,
    reference: payment.reference,
    failureReason: payment.failureReason,
    paidAt: payment.paidAt,
    refundedAt: payment.refundedAt,
    createdAt: payment.createdAt,
  };
}

const toEvent = (payment: Payment): PaymentEvent => ({
  id: payment.id,
  type: payment.type,
  method: payment.method,
  status: payment.status,
  amount: payment.amount,
  refundedAmount: payment.refundedAmount,
  failureReason: payment.failureReason,
});

// Day 5: paying for a request. The rules of WHAT is due are the pure
// functions in payment-rules.ts; this service loads the data, moves the
// money (WalletService / PAYMENT_GATEWAY) and saves the result.
@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepo: Repository<Payment>,
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    private readonly dataSource: DataSource,
    private readonly walletService: WalletService,
    private readonly earningsService: EarningsService,
    private readonly providersService: ProvidersService,
    private readonly partnersService: PartnersService,
    private readonly liveUpdates: LiveUpdatesService,
    // Interface injected through its token (custom provider, like Day 4)
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  // ---------- POST /api/payments/requests/:id/pay (CUSTOMER) ----------

  async pay(user: AuthUser, requestId: string, dto: PayDto) {
    // Step 1, one transaction with the request row LOCKED: a second "pay"
    // click, a cancel or an accept waits until we commit.
    let payment = await this.dataSource.transaction(async (manager) => {
      const { request, snapshot } = await this.lockForPayment(
        manager,
        requestId,
      );
      if (request.customerId !== user.id) {
        throw new ForbiddenException('You can only pay for your own requests');
      }
      const payments = await manager.find(Payment, { where: { requestId } });
      if (
        payments.some(
          (p) =>
            p.status === PaymentStatus.PENDING && isGatewayMethod(p.method),
        )
      ) {
        throw new ConflictException(
          'A payment for this request is still being processed. Try again in a moment.',
        );
      }
      // The SERVER decides the type and amount (the body has no amount)
      const { due, reason } = duePayment(snapshot, payments);
      if (!due) throw new ConflictException(reason);

      const created = await manager.save(
        manager.create(Payment, {
          requestId,
          payerId: user.id,
          method: dto.method,
          type: due.type,
          amount: due.amount,
          status: PaymentStatus.PENDING, // CASH stays PENDING until confirmed
        }),
      );

      // WALLET: the debit and the payment in the SAME transaction. If the
      // balance is too low, post() throws 402 and both are rolled back.
      if (dto.method === PaymentMethod.WALLET) {
        await this.walletService.post(
          {
            userId: user.id,
            type: WalletTransactionType.DEBIT,
            amount: due.amount,
            reason: `${PAYMENT_FOR[due.type]} for request ${shortId(requestId)}`,
            paymentId: created.id,
          },
          manager,
        );
        created.status = PaymentStatus.PAID;
        created.paidAt = new Date();
        created.reference = `WALLET-${shortId(created.id)}`;
        await manager.save(created);
        await this.earningsService.recordIfFullyPaid(manager, requestId);
      }
      return created;
    });

    // Step 2 (CARD / JAZZCASH / EASYPAISA): ask the gateway OUTSIDE the
    // transaction, so no row stays locked while an outside company answers
    if (isGatewayMethod(payment.method)) {
      payment = await this.finishGatewayPayment(payment, dto);
    }

    await this.liveUpdates.paymentChanged(requestId, toEvent(payment));
    if (payment.status === PaymentStatus.FAILED) {
      throw new PaymentRequiredException(
        `Payment failed: ${payment.failureReason}. Nothing was charged; try another card or method.`,
      );
    }
    return {
      message: this.payMessage(payment),
      payment: toPaymentView(payment),
      summary: (await this.summaryFor(requestId)).summary,
    };
  }

  private payMessage(payment: Payment) {
    const amount = formatPkr(payment.amount);
    const what = PAYMENT_FOR[payment.type].toLowerCase();
    if (payment.status === PaymentStatus.PAID) {
      return `${amount} for the ${what} paid with ${payment.method}.`;
    }
    if (payment.status === PaymentStatus.REFUNDED) {
      return `${amount} was charged, but the request had been cancelled, so it was refunded to your wallet.`;
    }
    return payment.type === PaymentType.FUEL_PREPAY
      ? `Cash on delivery: pay ${amount} for the fuel to the rider.`
      : `Pay ${amount} in cash to the provider. They will confirm it.`;
  }

  // Charges through PAYMENT_GATEWAY, then saves PAID or FAILED
  private async finishGatewayPayment(payment: Payment, dto: PayDto) {
    let result: ChargeResult;
    try {
      result = await this.gateway.charge({
        amount: payment.amount,
        method: payment.method as GatewayMethod, // checked by isGatewayMethod
        description: `Hamraah ${PAYMENT_FOR[payment.type]} ${shortId(payment.requestId)}`,
        cardNumber: dto.cardNumber,
        mobileNumber: dto.mobileNumber,
      });
    } catch {
      result = {
        success: false,
        reference: 'NO-ANSWER',
        reason: 'The payment gateway did not answer',
      };
    }

    return this.dataSource.transaction(async (manager) => {
      const { request } = await this.lockForPayment(manager, payment.requestId);
      const fresh = await manager.findOneByOrFail(Payment, { id: payment.id });
      fresh.reference = result.reference;

      if (!result.success) {
        fresh.status = PaymentStatus.FAILED;
        fresh.failureReason = result.reason.slice(0, 200);
        return manager.save(fresh);
      }

      fresh.status = PaymentStatus.PAID;
      fresh.paidAt = new Date();
      if (request.status === RequestStatus.CANCELLED) {
        // The customer cancelled while the gateway was answering: the money
        // arrived for nothing, so it goes straight back to the wallet
        await this.refundToWallet(manager, fresh, 'Refund: request cancelled');
      }
      await manager.save(fresh);
      await this.earningsService.recordIfFullyPaid(manager, payment.requestId);
      return fresh;
    });
  }

  // ---------- POST /api/payments/requests/:id/cash-received (PROVIDER) ----------

  // The provider got the cash: every PENDING CASH payment becomes PAID
  async confirmCash(user: AuthUser, requestId: string) {
    const provider = await this.providersService.getMine(user.id);
    const confirmed = await this.dataSource.transaction(async (manager) => {
      const { request } = await this.lockForPayment(manager, requestId);
      if (request.providerId !== provider.id) {
        throw new ForbiddenException(
          'Only the provider of this job can confirm the cash',
        );
      }
      const pending = await manager.find(Payment, {
        where: {
          requestId,
          method: PaymentMethod.CASH,
          status: PaymentStatus.PENDING,
        },
      });
      if (pending.length === 0) {
        throw new ConflictException(
          'No cash payment is waiting for confirmation (the customer chooses CASH with POST /api/payments/requests/:id/pay)',
        );
      }
      for (const cash of pending) {
        cash.status = PaymentStatus.PAID;
        cash.paidAt = new Date();
        cash.confirmedById = user.id;
        cash.reference = `CASH-${shortId(cash.id)}`;
      }
      await manager.save(pending);
      await this.earningsService.recordIfFullyPaid(manager, requestId);
      return pending;
    });

    for (const cash of confirmed) {
      await this.liveUpdates.paymentChanged(requestId, toEvent(cash));
    }
    const total = confirmed.reduce((sum, p) => addMoney(sum, p.amount), 0);
    return {
      message: `Cash received: ${formatPkr(total)}. Thank you!`,
      payments: confirmed.map(toPaymentView),
      summary: (await this.summaryFor(requestId)).summary,
    };
  }

  // ---------- GET /api/payments/requests/:id ----------

  // Same access rule as GET /api/requests/:id: the customer, the assigned
  // provider, that provider's partner, or an admin
  async findForRequest(user: AuthUser, requestId: string) {
    const request = await this.requestsRepo.findOne({
      where: { id: requestId },
      select: { id: true, customerId: true, providerId: true, partnerId: true },
    });
    if (!request) throw new NotFoundException('Request not found');
    const mine =
      user.role === Role.PROVIDER
        ? { providerId: (await this.providersService.findByUser(user.id))?.id }
        : user.role === Role.PARTNER
          ? { partnerId: (await this.partnersService.findByOwner(user.id))?.id }
          : {};
    if (!viewerOf(request, user, mine)) {
      throw new ForbiddenException(
        "Only the request's customer, its provider, that provider's partner or an admin can see its payments",
      );
    }
    return this.summaryFor(requestId);
  }

  // The summary + every payment (newest first)
  async summaryFor(requestId: string) {
    const request = await this.requestsRepo.findOne({
      where: { id: requestId },
      relations: { serviceType: true },
    });
    if (!request) throw new NotFoundException('Request not found');
    const payments = await this.paymentsRepo.find({
      where: { requestId },
      order: { createdAt: 'DESC' },
    });
    return {
      requestId,
      status: request.status,
      service: request.serviceType.code,
      summary: paymentSummary(this.snapshotOf(request), payments),
      payments: payments.map(toPaymentView),
    };
  }

  // ---------- Used by the request flow (inside ITS transaction) ----------

  // FUEL: the rider may only go ON_THE_WAY once the fuel is paid, or the
  // customer chose cash on delivery (the fuel is bought at the pump first)
  async isFuelPrepayReady(manager: EntityManager, requestId: string) {
    return fuelPrepayReady(
      await manager.find(Payment, { where: { requestId } }),
    );
  }

  // Reviews need a fully paid request
  async isFullyPaid(manager: EntityManager, request: ServiceRequest) {
    const withService = await manager.findOneOrFail(ServiceRequest, {
      where: { id: request.id },
      relations: { serviceType: true },
    });
    const payments = await manager.find(Payment, {
      where: { requestId: request.id },
    });
    return isFullyPaid(this.snapshotOf(withService), payments);
  }

  // COMPLETED (FUEL): fewer litres delivered than prepaid -> lower the cash
  // amount, or refund the difference to the wallet. Returns a note for the
  // timeline, and the changed payment for the live update.
  async settleFuelAtCompletion(
    manager: EntityManager,
    request: ServiceRequest,
  ): Promise<{ note: string; payment: Payment } | null> {
    const prepay = await manager.findOne(Payment, {
      where: [
        {
          requestId: request.id,
          type: PaymentType.FUEL_PREPAY,
          status: PaymentStatus.PAID,
        },
        {
          requestId: request.id,
          type: PaymentType.FUEL_PREPAY,
          status: PaymentStatus.PENDING,
        },
      ],
    });
    const change = fuelAdjustmentAtCompletion(
      fuelCostOf(request.priceBreakdown),
      prepay ?? undefined,
    );
    if (!prepay || !change) return null;

    if (change.kind === 'REDUCE_CASH') {
      prepay.amount = change.newAmount;
      await manager.save(prepay);
      return {
        note: `Cash for the fuel is now ${formatPkr(change.newAmount)}.`,
        payment: prepay,
      };
    }
    await this.walletService.post(
      {
        userId: request.customerId,
        type: WalletTransactionType.CREDIT,
        amount: change.difference,
        reason: `Refund: fuel not delivered (request ${shortId(request.id)})`,
        paymentId: prepay.id,
      },
      manager,
    );
    prepay.refundedAmount = addMoney(prepay.refundedAmount, change.difference);
    prepay.refundedAt = new Date();
    await manager.save(prepay);
    return {
      note: `${formatPkr(change.difference)} for undelivered fuel refunded to the wallet.`,
      payment: prepay,
    };
  }

  // CANCELLED: paid money goes back to the wallet; cash that was never
  // collected is closed as FAILED. Returns what changed, and the total.
  async refundForCancellation(manager: EntityManager, requestId: string) {
    const payments = await manager.find(Payment, { where: { requestId } });
    const changed: Payment[] = [];
    let refunded = 0;
    for (const payment of payments) {
      if (payment.status === PaymentStatus.PAID) {
        const amount = await this.refundToWallet(
          manager,
          payment,
          `Refund: request ${shortId(requestId)} cancelled`,
        );
        refunded = addMoney(refunded, amount);
        changed.push(payment);
      } else if (
        payment.status === PaymentStatus.PENDING &&
        payment.method === PaymentMethod.CASH
      ) {
        payment.status = PaymentStatus.FAILED;
        payment.failureReason =
          'The request was cancelled before the cash was collected';
        changed.push(payment);
      }
    }
    await manager.save(changed);
    return { refunded, changed };
  }

  // Called AFTER the caller's transaction committed (cancel, completion):
  // tells the customer and the provider what happened to these payments
  async announce(requestId: string, payments: Payment[]) {
    for (const payment of payments) {
      await this.liveUpdates.paymentChanged(requestId, toEvent(payment));
    }
  }

  // ---------- Helpers ----------

  // Whatever is left of a PAID payment goes back to the payer's wallet
  private async refundToWallet(
    manager: EntityManager,
    payment: Payment,
    reason: string,
  ): Promise<number> {
    const amount = netAmount(payment);
    if (amount > 0) {
      await this.walletService.post(
        {
          userId: payment.payerId,
          type: WalletTransactionType.CREDIT,
          amount,
          reason,
          paymentId: payment.id,
        },
        manager,
      );
    }
    payment.refundedAmount = payment.amount;
    payment.status = PaymentStatus.REFUNDED;
    payment.refundedAt = new Date();
    return amount;
  }

  // The request row locked (SELECT ... FOR UPDATE), then its service code
  // in a second query: PostgreSQL cannot lock the outer join that loading
  // a relation needs (same pattern as Day 4's job steps)
  private async lockForPayment(manager: EntityManager, requestId: string) {
    const request = await manager.findOne(ServiceRequest, {
      where: { id: requestId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!request) throw new NotFoundException('Request not found');
    const { serviceType } = await manager.findOneOrFail(ServiceRequest, {
      where: { id: requestId },
      relations: { serviceType: true },
    });
    request.serviceType = serviceType; // the locked row + its service code
    return { request, snapshot: this.snapshotOf(request) };
  }

  private snapshotOf(request: ServiceRequest): RequestForPayment {
    return {
      status: request.status,
      serviceCode: request.serviceType.code,
      priceEstimate: request.priceEstimate,
      finalPrice: request.finalPrice,
      priceBreakdown: request.priceBreakdown,
    };
  }
}
