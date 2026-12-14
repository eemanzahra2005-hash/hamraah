// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: compares what the receipt says with what the customer was billed.
// Pure functions, unit-tested in receipt-check.spec.ts.
import { ReceiptCheckStatus } from '../common/enums';
import { toPaisa } from '../common/money';
import { fuelCostOf } from '../payments/payment-rules';
import { PriceLine } from '../pricing/pricing-strategy.interface';
import { RequestDetails } from '../requests/entities/service-request.entity';
import { ReceiptValues } from './receipt-parser';

// A receipt may differ by up to 5% (pump meters and OCR rounding).
// More than that means the customer may have been short-changed.
export const RECEIPT_TOLERANCE_PERCENT = 5;

export interface ExpectedReceipt {
  litres: number;
  amount: number;
}

// What the receipt SHOULD say: the litres the rider reported at COMPLETED
// (or the litres ordered) and the fuel line of the final bill, i.e.
// litres x the price per litre we quoted.
export function expectedFromRequest(
  details: RequestDetails,
  breakdown: PriceLine[] | null,
): ExpectedReceipt {
  return {
    litres: details.litresDelivered ?? details.litres ?? 0,
    amount: fuelCostOf(breakdown),
  };
}

// How far "read" is from "expected", in percent (0 = exact)
export function differencePercent(read: number, expected: number): number {
  if (expected === 0) return read === 0 ? 0 : 100;
  return (Math.abs(read - expected) / expected) * 100;
}

// Money is compared in paisa so 796.35 vs 796.35 is exactly 0%
const within = (read: number, expected: number, tolerance: number) =>
  differencePercent(toPaisa(read), toPaisa(expected)) <= tolerance;

export interface ReceiptComparison {
  status: ReceiptCheckStatus;
  notes: string[]; // why, in plain words (shown to the admin and partner)
}

// MATCH       both values were read and both are within 5%
// MISMATCH    at least one value was read and is MORE than 5% off
//             (one clear difference is enough, even if the other is missing)
// UNREADABLE  nothing was read, or only one value was read and it is fine:
//             we cannot confirm the receipt, so an admin looks at the photo
export function compareReceipt(
  read: ReceiptValues,
  expected: ExpectedReceipt,
  tolerancePercent = RECEIPT_TOLERANCE_PERCENT,
): ReceiptComparison {
  const notes: string[] = [];
  let mismatch = false;
  let missing = 0;

  const check = (
    label: string,
    value: number | null,
    want: number,
    unit: string,
  ) => {
    if (value === null) {
      missing++;
      notes.push(`${label} could not be read`);
      return;
    }
    const off = differencePercent(toPaisa(value), toPaisa(want));
    if (within(value, want, tolerancePercent)) {
      notes.push(
        `${label} ${value} ${unit} matches ${want} ${unit} (${off.toFixed(1)}% off)`,
      );
    } else {
      mismatch = true;
      notes.push(
        `${label} ${value} ${unit} does not match ${want} ${unit} (${off.toFixed(1)}% off, more than ${tolerancePercent}%)`,
      );
    }
  };
  check('Litres', read.litres, expected.litres, 'L');
  check('Amount', read.amount, expected.amount, 'PKR');

  let status: ReceiptCheckStatus = ReceiptCheckStatus.MATCH;
  if (mismatch) status = ReceiptCheckStatus.MISMATCH;
  else if (missing > 0) status = ReceiptCheckStatus.UNREADABLE;
  return { status, notes };
}
