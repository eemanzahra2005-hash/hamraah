// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Day 5: injection token for the payment gateway, like PRICING_STRATEGY
// (Day 4). PaymentGateway is an interface, which does not exist at runtime,
// so a Symbol is the key Nest uses to find the class:
//   provide: { provide: PAYMENT_GATEWAY, useClass: SimulatedGateway }
//   inject:  @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway
export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

// The simulated gateway declines this test card (spaces are ignored), so
// the "payment failed" path can be shown in Swagger and Postman.
export const DECLINED_TEST_CARD = '4000000000000002';
