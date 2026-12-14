// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { PaymentMethod } from '../../common/enums';

// Day 5: the methods that go through an outside payment company
export const GATEWAY_METHODS = [
  PaymentMethod.CARD,
  PaymentMethod.JAZZCASH,
  PaymentMethod.EASYPAISA,
] as const;
export type GatewayMethod = (typeof GATEWAY_METHODS)[number];

export const isGatewayMethod = (
  method: PaymentMethod,
): method is GatewayMethod =>
  (GATEWAY_METHODS as readonly PaymentMethod[]).includes(method);

// What we ask the gateway to charge
export interface ChargeRequest {
  amount: number; // PKR
  method: GatewayMethod;
  description: string; // shown on the customer's statement
  cardNumber?: string; // CARD only; used for this call, never stored
  mobileNumber?: string; // JAZZCASH / EASYPAISA account
}

// Its answer. reference = the gateway's transaction id (also for a decline,
// so support can look it up).
export type ChargeResult =
  | { success: true; reference: string; label: string }
  | { success: false; reference: string; reason: string };

// The contract every payment gateway follows. PaymentsService and
// WalletService only know this interface, injected with the
// PAYMENT_GATEWAY token; PaymentsModule decides which class is behind it
// (today SimulatedGateway; a real JazzCash or card class later, with no
// change to the services).
export interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeResult>;
}
