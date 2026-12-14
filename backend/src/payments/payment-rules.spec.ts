// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: what the customer must pay, and when.
import {
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  RequestStatus,
  ServiceCode,
} from '../common/enums';
import {
  duePayment,
  fuelAdjustmentAtCompletion,
  fuelPrepayReady,
  isFullyPaid,
  PaymentLike,
  RequestForPayment,
} from './payment-rules';

// A fuel order: 3 L of petrol (796.35) + fees (353.20) = 1,149.55
const fuelRequest = (status: RequestStatus): RequestForPayment => ({
  status,
  serviceCode: ServiceCode.FUEL,
  priceEstimate: 1149.55,
  finalPrice: status === RequestStatus.COMPLETED ? 1149.55 : null,
  priceBreakdown: [
    { code: 'BASE_FEE', label: 'Call-out fee', amount: 250 },
    { code: 'FUEL_DELIVERY', label: 'Delivery', amount: 103.2 },
    { code: 'FUEL', label: '3 L Petrol', amount: 796.35 },
  ],
});

const payment = (over: Partial<PaymentLike>): PaymentLike => ({
  type: PaymentType.FUEL_PREPAY,
  method: PaymentMethod.WALLET,
  status: PaymentStatus.PAID,
  amount: 796.35,
  refundedAmount: 0,
  ...over,
});

describe('duePayment', () => {
  it('asks for nothing while SEARCHING (no rider yet)', () => {
    expect(duePayment(fuelRequest(RequestStatus.SEARCHING), []).due).toBeNull();
  });

  it('asks for the FUEL once a rider accepted: litres x price', () => {
    expect(duePayment(fuelRequest(RequestStatus.ACCEPTED), []).due).toEqual({
      type: PaymentType.FUEL_PREPAY,
      amount: 796.35,
    });
  });

  it('does not ask twice for the fuel (paid, or cash on delivery chosen)', () => {
    const cash = payment({
      method: PaymentMethod.CASH,
      status: PaymentStatus.PENDING,
    });
    expect(
      duePayment(fuelRequest(RequestStatus.ON_THE_WAY), [cash]).due,
    ).toBeNull();
  });

  it('a FAILED card payment does not count: the fuel is due again', () => {
    const failed = payment({
      method: PaymentMethod.CARD,
      status: PaymentStatus.FAILED,
    });
    expect(
      duePayment(fuelRequest(RequestStatus.ACCEPTED), [failed]).due?.amount,
    ).toBe(796.35);
  });

  it('after COMPLETED asks only for what the fuel payment did not cover', () => {
    expect(
      duePayment(fuelRequest(RequestStatus.COMPLETED), [payment({})]).due,
    ).toEqual({ type: PaymentType.SERVICE, amount: 353.2 });
  });

  it('other services pay everything after COMPLETED, nothing before', () => {
    const tyre: RequestForPayment = {
      status: RequestStatus.IN_PROGRESS,
      serviceCode: ServiceCode.TYRE,
      priceEstimate: 548,
      finalPrice: null,
      priceBreakdown: [],
    };
    expect(duePayment(tyre, []).due).toBeNull();
    expect(
      duePayment(
        { ...tyre, status: RequestStatus.COMPLETED, finalPrice: 548 },
        [],
      ).due,
    ).toEqual({ type: PaymentType.SERVICE, amount: 548 });
  });

  it('nothing to pay for a cancelled request', () => {
    const { due, reason } = duePayment(
      fuelRequest(RequestStatus.CANCELLED),
      [],
    );
    expect(due).toBeNull();
    expect(reason).toContain('cancelled');
  });
});

describe('fuelPrepayReady (may the rider leave the pump?)', () => {
  it('yes when the fuel is PAID, or cash on delivery was chosen', () => {
    expect(fuelPrepayReady([payment({})])).toBe(true);
    expect(
      fuelPrepayReady([
        payment({ method: PaymentMethod.CASH, status: PaymentStatus.PENDING }),
      ]),
    ).toBe(true);
  });

  it('no when nothing was paid, or a card payment is still PENDING / FAILED', () => {
    expect(fuelPrepayReady([])).toBe(false);
    expect(
      fuelPrepayReady([
        payment({ method: PaymentMethod.CARD, status: PaymentStatus.PENDING }),
        payment({ method: PaymentMethod.CARD, status: PaymentStatus.FAILED }),
      ]),
    ).toBe(false);
  });
});

describe('isFullyPaid', () => {
  const completed = fuelRequest(RequestStatus.COMPLETED);
  const service = payment({ type: PaymentType.SERVICE, amount: 353.2 });

  it('is true when PAID money covers the final price', () => {
    expect(isFullyPaid(completed, [payment({}), service])).toBe(true);
  });

  it('is false while cash is still PENDING (the provider has not confirmed)', () => {
    const pendingCash = {
      ...service,
      method: PaymentMethod.CASH,
      status: PaymentStatus.PENDING,
    };
    expect(isFullyPaid(completed, [payment({}), pendingCash])).toBe(false);
  });

  it('is false before COMPLETED, and when something is missing', () => {
    expect(isFullyPaid(fuelRequest(RequestStatus.ARRIVED), [payment({})])).toBe(
      false,
    );
    expect(isFullyPaid(completed, [payment({})])).toBe(false);
  });
});

describe('fuelAdjustmentAtCompletion (fewer litres delivered)', () => {
  it('lowers a cash payment that was not collected yet', () => {
    const cash = payment({
      method: PaymentMethod.CASH,
      status: PaymentStatus.PENDING,
      amount: 1327.25, // 5 L
    });
    expect(fuelAdjustmentAtCompletion(1194.53, cash)).toEqual({
      kind: 'REDUCE_CASH',
      newAmount: 1194.53,
      difference: 132.72,
    });
  });

  it('refunds the difference to the wallet when it was already paid', () => {
    expect(
      fuelAdjustmentAtCompletion(1194.53, payment({ amount: 1327.25 })),
    ).toEqual({ kind: 'REFUND_TO_WALLET', difference: 132.72 });
  });

  it('does nothing when every litre was delivered', () => {
    expect(fuelAdjustmentAtCompletion(796.35, payment({}))).toBeNull();
    expect(fuelAdjustmentAtCompletion(796.35, undefined)).toBeNull();
  });
});
