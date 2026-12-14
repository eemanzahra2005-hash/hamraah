// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: comparing the receipt with the order (5% tolerance).
import { ReceiptCheckStatus } from '../common/enums';
import type { PriceLine } from '../pricing/pricing-strategy.interface';
import {
  compareReceipt,
  differencePercent,
  expectedFromRequest,
  RECEIPT_TOLERANCE_PERCENT,
} from './receipt-check';

const { MATCH, MISMATCH, UNREADABLE } = ReceiptCheckStatus;
// 3 litres of petrol at PKR 265.45
const expected = { litres: 3, amount: 796.35 };

describe('compareReceipt (5% tolerance)', () => {
  it('uses 5% by default', () => {
    expect(RECEIPT_TOLERANCE_PERCENT).toBe(5);
  });

  it('MATCH when both values are exact', () => {
    expect(compareReceipt({ litres: 3, amount: 796.35 }, expected).status).toBe(
      MATCH,
    );
  });

  it('MATCH up to exactly 5% off (pump meter / OCR rounding)', () => {
    // 3.15 L is exactly +5%; PKR 756.54 is just inside -5% of 796.35
    expect(
      compareReceipt({ litres: 3.15, amount: 756.54 }, expected).status,
    ).toBe(MATCH);
  });

  it('MISMATCH just over 5% (3.16 L is +5.3%)', () => {
    const result = compareReceipt({ litres: 3.16, amount: 796.35 }, expected);
    expect(result.status).toBe(MISMATCH);
    expect(result.notes[0]).toContain('5.3% off');
  });

  it('MISMATCH when the customer got clearly less fuel', () => {
    // receipt says 2 L / PKR 530.90 but 3 L was billed
    const result = compareReceipt({ litres: 2, amount: 530.9 }, expected);
    expect(result.status).toBe(MISMATCH);
    expect(result.notes).toEqual([
      'Litres 2 L does not match 3 L (33.3% off, more than 5%)',
      'Amount 530.9 PKR does not match 796.35 PKR (33.3% off, more than 5%)',
    ]);
  });

  it('MISMATCH even if only one value was read, when that one is wrong', () => {
    expect(compareReceipt({ litres: 2, amount: null }, expected).status).toBe(
      MISMATCH,
    );
  });

  it('UNREADABLE when nothing was read', () => {
    expect(
      compareReceipt({ litres: null, amount: null }, expected).status,
    ).toBe(UNREADABLE);
  });

  it('UNREADABLE when one value is fine but the other is missing (cannot confirm)', () => {
    const result = compareReceipt({ litres: 3, amount: null }, expected);
    expect(result.status).toBe(UNREADABLE);
    expect(result.notes).toContain('Amount could not be read');
  });

  it('accepts a different tolerance', () => {
    const read = { litres: 3.2, amount: 849.44 }; // +6.7%
    expect(compareReceipt(read, expected).status).toBe(MISMATCH);
    expect(compareReceipt(read, expected, 10).status).toBe(MATCH);
  });
});

describe('differencePercent', () => {
  it('is the distance from the expected value in percent', () => {
    expect(differencePercent(105, 100)).toBe(5);
    expect(differencePercent(95, 100)).toBe(5);
    expect(differencePercent(0, 0)).toBe(0);
    expect(differencePercent(1, 0)).toBe(100);
  });
});

describe('expectedFromRequest', () => {
  const breakdown: PriceLine[] = [
    { code: 'BASE_FEE', label: 'Fuel Delivery call-out fee', amount: 250 },
    {
      code: 'FUEL',
      label: '4.5 L Petrol x PKR 265.45/L (delivered)',
      quantity: 4.5,
      unitPrice: 265.45,
      amount: 1194.53,
    },
  ];

  it('uses the litres DELIVERED and the fuel line of the final bill', () => {
    expect(
      expectedFromRequest({ litres: 5, litresDelivered: 4.5 }, breakdown),
    ).toEqual({ litres: 4.5, amount: 1194.53 });
  });

  it('falls back to the litres ordered', () => {
    expect(expectedFromRequest({ litres: 5 }, breakdown).litres).toBe(5);
  });
});
