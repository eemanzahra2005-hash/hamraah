// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: reading litres and the amount from OCR text.
import { parseFuelReceipt } from './receipt-parser';

// Exactly what Tesseract read from postman/sample-fuel-receipt.png
const SAMPLE_OCR_TEXT = `BLUE AREA SERVICE STATION
Hamraah partner pump - Islamabad
Date: 15/12/2026 Time: 14:32
Pump: 2 Nozzle: 3

Product: PETROL (PMG)

Rate/Ltr: Rs 265.45

Volume: 3.00 L

Amount: Rs 796.35

Paid: CASH Thank you!
`;

describe('parseFuelReceipt', () => {
  it('reads the sample receipt (and ignores the rate per litre)', () => {
    expect(parseFuelReceipt(SAMPLE_OCR_TEXT)).toEqual({
      litres: 3,
      amount: 796.35,
    });
  });

  it('understands other common labels and units', () => {
    expect(
      parseFuelReceipt('QTY 4.5 LTRS\nUNIT PRICE 265.45\nTOTAL PKR 1,194.53'),
    ).toEqual({ litres: 4.5, amount: 1194.53 });
    expect(parseFuelReceipt('Litres: 2\nNet Amt: 530.90')).toEqual({
      litres: 2,
      amount: 530.9,
    });
  });

  it('falls back to "3.00 L" / "Rs 796" on lines without a label', () => {
    expect(parseFuelReceipt('PETROL 3.00 L\nRs.796.35')).toEqual({
      litres: 3,
      amount: 796.35,
    });
  });

  it('never takes the date, the time or the price per litre', () => {
    expect(
      parseFuelReceipt('Date 15/12/2026 14:32\nPrice/L Rs 265.45'),
    ).toEqual({ litres: null, amount: null });
  });

  it('gives null for unreadable text and for impossible values', () => {
    expect(parseFuelReceipt('')).toEqual({ litres: null, amount: null });
    expect(parseFuelReceipt('#@! ~~ blurry ~~')).toEqual({
      litres: null,
      amount: null,
    });
    // "3.00" read as "300" by OCR: 300 litres on a bike is a misread
    expect(parseFuelReceipt('Volume: 300 L').litres).toBeNull();
  });
});
