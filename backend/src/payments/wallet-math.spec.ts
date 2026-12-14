// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: the wallet balance maths used by WalletService.post().
import { BadRequestException } from '@nestjs/common';
import { WalletTransactionType } from '../common/enums';
import { PaymentRequiredException } from './payment-required.exception';
import { balanceAfterEntry } from './wallet-math';

const { CREDIT, DEBIT } = WalletTransactionType;

describe('balanceAfterEntry (wallet maths)', () => {
  it('adds a CREDIT and subtracts a DEBIT', () => {
    expect(balanceAfterEntry(1000, CREDIT, 500)).toBe(1500);
    expect(balanceAfterEntry(1500, DEBIT, 353.2)).toBe(1146.8);
  });

  it('works in paisa, so decimals add up exactly (no 0.30000000000000004)', () => {
    expect(balanceAfterEntry(0.1, CREDIT, 0.2)).toBe(0.3);
    expect(balanceAfterEntry(1149.55, DEBIT, 796.35)).toBe(353.2);
  });

  it('allows spending the whole balance (exactly 0 left)', () => {
    expect(balanceAfterEntry(796.35, DEBIT, 796.35)).toBe(0);
  });

  it('refuses (402) a debit bigger than the balance', () => {
    expect(() => balanceAfterEntry(100, DEBIT, 100.01)).toThrow(
      PaymentRequiredException,
    );
    try {
      balanceAfterEntry(100, DEBIT, 250);
    } catch (error) {
      expect((error as PaymentRequiredException).getStatus()).toBe(402);
      expect((error as Error).message).toContain('PKR 100.00');
      expect((error as Error).message).toContain('PKR 250.00');
    }
  });

  it('refuses (400) a zero, negative or broken amount', () => {
    for (const amount of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => balanceAfterEntry(100, CREDIT, amount)).toThrow(
        BadRequestException,
      );
    }
  });

  it('a series of entries gives the same result as one sum (ledger check)', () => {
    const entries: [WalletTransactionType, number][] = [
      [CREDIT, 5000],
      [DEBIT, 353.2],
      [DEBIT, 796.35],
      [CREDIT, 79.64], // refund: fewer litres delivered
      [DEBIT, 1200.09],
    ];
    let balance = 0;
    for (const [type, amount] of entries) {
      balance = balanceAfterEntry(balance, type, amount);
    }
    expect(balance).toBe(2730);
  });
});
