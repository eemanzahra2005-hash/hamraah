// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: WHAT the customer has to pay, and WHEN, as pure functions.
// PaymentsService loads the request and its payments, and these functions
// decide; the unit tests call them directly with plain objects.
//
//   FUEL:   ACCEPTED ... IN_PROGRESS -> FUEL_PREPAY = litres x price per litre
//           (before the rider leaves the pump; CASH = cash on delivery)
//           COMPLETED                -> SERVICE = final price - fuel already covered
//   others: COMPLETED                -> SERVICE = final price
import {
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  RequestStatus,
  ServiceCode,
} from '../common/enums';
import { formatPkr, fromPaisa, toPaisa } from '../common/money';
import type { PriceLine } from '../pricing/pricing-strategy.interface';

// The payment fields the rules read (a full Payment entity also fits)
export interface PaymentLike {
  type: PaymentType;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  refundedAmount: number;
}

// The request fields the rules read
export interface RequestForPayment {
  status: RequestStatus;
  serviceCode: ServiceCode;
  priceEstimate: number | null;
  finalPrice: number | null;
  priceBreakdown: PriceLine[] | null;
}

export interface DuePayment {
  type: PaymentType;
  amount: number;
}

// While the job runs, a fuel order can (and must) prepay the fuel
const FUEL_PREPAY_STATUSES: readonly RequestStatus[] = [
  RequestStatus.ACCEPTED,
  RequestStatus.ON_THE_WAY,
  RequestStatus.ARRIVED,
  RequestStatus.IN_PROGRESS,
];

// A payment that still counts: PAID, or PENDING (cash promised, or the
// gateway is still answering). FAILED and REFUNDED do not count.
export const isLive = (p: PaymentLike) =>
  p.status === PaymentStatus.PAID || p.status === PaymentStatus.PENDING;

// What is left of a payment after refunds, in paisa
const netPaisa = (p: PaymentLike) =>
  toPaisa(p.amount) - toPaisa(p.refundedAmount);

export const netAmount = (p: PaymentLike) => fromPaisa(netPaisa(p));

// The FUEL line of a price breakdown (0 for other services)
export function fuelCostOf(breakdown: PriceLine[] | null): number {
  const paisa = (breakdown ?? [])
    .filter((line) => line.code === 'FUEL')
    .reduce((sum, line) => sum + toPaisa(line.amount), 0);
  return fromPaisa(paisa);
}

// The price the customer owes in the end (the estimate until COMPLETED)
export const totalPriceOf = (request: RequestForPayment) =>
  request.finalPrice ?? request.priceEstimate ?? 0;

// Can the fuel rider leave the pump? The fuel must be PAID, or the
// customer must have chosen cash on delivery (a PENDING CASH payment).
export function fuelPrepayReady(payments: PaymentLike[]): boolean {
  return payments.some(
    (p) =>
      p.type === PaymentType.FUEL_PREPAY &&
      (p.status === PaymentStatus.PAID ||
        (p.status === PaymentStatus.PENDING &&
          p.method === PaymentMethod.CASH)),
  );
}

// What can be paid RIGHT NOW. due = null means nothing; reason says why
// (it becomes the 409 message).
export function duePayment(
  request: RequestForPayment,
  payments: PaymentLike[],
): { due: DuePayment | null; reason: string } {
  const isFuel = request.serviceCode === ServiceCode.FUEL;

  if (request.status === RequestStatus.CANCELLED) {
    return {
      due: null,
      reason: 'This request was cancelled, so there is nothing to pay',
    };
  }

  if (request.status !== RequestStatus.COMPLETED) {
    if (isFuel && FUEL_PREPAY_STATUSES.includes(request.status)) {
      if (
        payments.some((p) => p.type === PaymentType.FUEL_PREPAY && isLive(p))
      ) {
        return {
          due: null,
          reason:
            'The fuel is already paid (or cash on delivery was chosen). The service fee is paid after the job is COMPLETED.',
        };
      }
      const amount = fuelCostOf(request.priceBreakdown);
      return amount > 0
        ? { due: { type: PaymentType.FUEL_PREPAY, amount }, reason: '' }
        : { due: null, reason: 'This request has no fuel to pay for' };
    }
    return {
      due: null,
      reason: isFuel
        ? 'Nothing to pay yet: the fuel is paid once a rider accepts, and the service fee after the job is COMPLETED'
        : 'The service is paid after the job is COMPLETED',
    };
  }

  // COMPLETED: whatever the live payments do not cover yet
  if (payments.some((p) => p.type === PaymentType.SERVICE && isLive(p))) {
    return {
      due: null,
      reason: payments.some(
        (p) =>
          p.type === PaymentType.SERVICE && p.status === PaymentStatus.PENDING,
      )
        ? 'The service payment is waiting: the provider has to confirm the cash (or the gateway is still answering)'
        : 'This request is fully paid',
    };
  }
  const coveredPaisa = payments
    .filter(isLive)
    .reduce((sum, p) => sum + netPaisa(p), 0);
  const duePaisa = toPaisa(totalPriceOf(request)) - coveredPaisa;
  return duePaisa > 0
    ? {
        due: { type: PaymentType.SERVICE, amount: fromPaisa(duePaisa) },
        reason: '',
      }
    : { due: null, reason: 'This request is fully paid' };
}

// Fully paid = COMPLETED, nothing waiting, and the PAID money (minus
// refunds) covers the final price. Reviews and earnings need this.
export function isFullyPaid(
  request: RequestForPayment,
  payments: PaymentLike[],
): boolean {
  if (request.status !== RequestStatus.COMPLETED) return false;
  if (payments.some((p) => p.status === PaymentStatus.PENDING)) return false;
  const paidPaisa = payments
    .filter((p) => p.status === PaymentStatus.PAID)
    .reduce((sum, p) => sum + netPaisa(p), 0);
  return paidPaisa >= toPaisa(totalPriceOf(request));
}

// FUEL at COMPLETED: fewer litres may have been delivered than ordered
// (the tank was full), so the fuel prepayment can be too high.
//   cash not collected yet -> lower the cash amount
//   already paid           -> refund the difference to the wallet
export type FuelAdjustment =
  | { kind: 'REDUCE_CASH'; newAmount: number; difference: number }
  | { kind: 'REFUND_TO_WALLET'; difference: number };

export function fuelAdjustmentAtCompletion(
  finalFuelCost: number,
  prepay: PaymentLike | undefined,
): FuelAdjustment | null {
  if (!prepay || !isLive(prepay)) return null;
  const overPaisa = netPaisa(prepay) - toPaisa(finalFuelCost);
  if (overPaisa <= 0) return null;
  if (prepay.status === PaymentStatus.PENDING) {
    // Only cash can be lowered; a gateway payment still being answered is
    // settled with the service payment instead
    return prepay.method === PaymentMethod.CASH
      ? {
          kind: 'REDUCE_CASH',
          newAmount: finalFuelCost,
          difference: fromPaisa(overPaisa),
        }
      : null;
  }
  return { kind: 'REFUND_TO_WALLET', difference: fromPaisa(overPaisa) };
}

// The summary shown by GET /api/payments/requests/:id and after paying
export function paymentSummary(
  request: RequestForPayment,
  payments: PaymentLike[],
) {
  const sum = (list: PaymentLike[], value: (p: PaymentLike) => number) =>
    fromPaisa(list.reduce((total, p) => total + value(p), 0));
  const { due, reason } = duePayment(request, payments);
  const paid = payments.filter((p) => p.status === PaymentStatus.PAID);
  const pending = payments.filter((p) => p.status === PaymentStatus.PENDING);
  const what =
    due?.type === PaymentType.FUEL_PREPAY ? 'the fuel' : 'the service';

  return {
    totalPrice: totalPriceOf(request),
    fuelCost: fuelCostOf(request.priceBreakdown),
    paid: sum(paid, netPaisa),
    refunded: sum(payments, (p) => toPaisa(p.refundedAmount)),
    waitingForCash: sum(
      pending.filter((p) => p.method === PaymentMethod.CASH),
      netPaisa,
    ),
    amountDue: due?.amount ?? 0,
    nextPayment: due,
    fullyPaid: isFullyPaid(request, payments),
    message: due
      ? `Pay ${formatPkr(due.amount)} for ${what} with POST /api/payments/requests/:id/pay`
      : reason,
  };
}
