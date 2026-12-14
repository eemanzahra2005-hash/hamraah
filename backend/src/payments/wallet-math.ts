// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: the wallet maths as a PURE function (no database), so the unit
// tests can check every case. WalletService calls it while the wallet row
// is locked.
import { BadRequestException } from '@nestjs/common';
import { WalletTransactionType } from '../common/enums';
import { formatPkr, fromPaisa, toPaisa } from '../common/money';
import { PaymentRequiredException } from './payment-required.exception';

// Business rules for POST /api/wallet/top-up
export const MIN_TOP_UP_PKR = 100;
export const MAX_TOP_UP_PKR = 20_000;

// The balance after one ledger entry:
//   CREDIT (top-up, refund): balance + amount
//   DEBIT  (payment):        balance - amount, never below 0 (402)
// Worked out in paisa, so PKR 0.10 + PKR 0.20 is exactly PKR 0.30.
export function balanceAfterEntry(
  balance: number,
  type: WalletTransactionType,
  amount: number,
): number {
  const amountPaisa = Number.isFinite(amount) ? toPaisa(amount) : NaN;
  if (!(amountPaisa > 0)) {
    // A bug in our code (the DTOs and services never ask for this)
    throw new BadRequestException('A wallet amount must be more than PKR 0');
  }
  const balancePaisa = toPaisa(balance);
  const next =
    type === WalletTransactionType.CREDIT
      ? balancePaisa + amountPaisa
      : balancePaisa - amountPaisa;
  if (next < 0) {
    throw new PaymentRequiredException(
      `Your wallet has ${formatPkr(balance)}, but ${formatPkr(amount)} is needed. ` +
        'Top up with POST /api/wallet/top-up or choose another payment method.',
    );
  }
  return fromPaisa(next);
}
