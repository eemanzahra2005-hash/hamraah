// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Injection token for the pricing strategy (Day 4).
// PricingStrategy is a TypeScript INTERFACE, and interfaces do not exist at
// runtime, so Nest cannot use the interface itself as the key. A token is the
// key instead:
//   provide: { provide: PRICING_STRATEGY, useClass: StandardPricingStrategy }
//   inject:  @Inject(PRICING_STRATEGY) private readonly pricing: PricingStrategy
// A Symbol is unique, so it can never clash with another provider's name.
// To try another way of pricing (e.g. surge pricing), only useClass changes.
export const PRICING_STRATEGY = Symbol('PRICING_STRATEGY');

// Pakistan Standard Time is UTC+5 all year (no daylight saving), so the
// night hours are worked out the same way whatever time zone the server uses.
export const PKT_UTC_OFFSET_HOURS = 5;
