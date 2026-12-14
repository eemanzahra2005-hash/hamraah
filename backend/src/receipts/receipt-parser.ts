// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: finds the litres and the rupee amount in the text that OCR read
// from a pump receipt. Pure (text in, numbers out) so it is unit-tested
// without Tesseract. Typical receipt lines:
//   Rate/Ltr: Rs 265.45      <- the PRICE per litre: must be ignored
//   Volume:   3.00 L         <- litres
//   Amount:   Rs 796.35      <- amount

export interface ReceiptValues {
  litres: number | null;
  amount: number | null;
}

// Sanity limits: OCR sometimes glues digits together ("3.00" -> "300"),
// and a 300-litre motorbike delivery is clearly a misread
const MAX_LITRES = 100;
const MAX_AMOUNT = 100_000;

// Words that mark a line as the PRICE PER LITRE, not the total
const RATE_WORDS = /\b(RATE|PRICE|UNIT|PER)\b|\/\s*(L|LTR|LITRE|LITER)\b/;
const LITRE_WORDS = /\b(VOLUME|VOL|QTY|QUANTITY|LITRES?|LITERS?|LTRS?)\b/;
const AMOUNT_WORDS = /\b(AMOUNT|AMT|TOTAL|SALE|NET)\b/;
// 3.00 L / 3 LTR / 3.5 LITRES
const NUMBER_WITH_LITRE_UNIT = /(\d+(?:\.\d+)?)\s*(L|LTRS?|LITRES?|LITERS?)\b/;
// Rs 796.35 / RS.796 / PKR 1,149.50
const NUMBER_AFTER_RUPEES = /\b(?:RS|PKR)\.?\s*(\d[\d,]*(?:\.\d+)?)/;

// "1,149.50" -> 1149.5 (thousands separators removed)
function toNumber(raw: string): number | null {
  const value = Number(raw.replace(/,/g, ''));
  return Number.isFinite(value) ? value : null;
}

// The LAST number on a line ("Amount: Rs 796.35" -> 796.35), skipping dates
// (15/12/2026) and times (14:32), which are never litres or rupees
function lastNumber(line: string): number | null {
  const cleaned = line
    .replace(/\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/g, ' ')
    .replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ');
  const numbers = cleaned.match(/\d[\d,]*(?:\.\d+)?/g);
  return numbers ? toNumber(numbers[numbers.length - 1]) : null;
}

const inRange = (value: number | null, max: number) =>
  value !== null && value > 0 && value <= max ? value : null;

export function parseFuelReceipt(text: string): ReceiptValues {
  const lines = text
    .toUpperCase()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !RATE_WORDS.test(line)); // never read the rate

  let litres: number | null = null;
  let amount: number | null = null;

  // 1st choice: a labelled line ("Volume: 3.00 L", "Amount: Rs 796.35")
  for (const line of lines) {
    if (litres === null && LITRE_WORDS.test(line)) {
      const unit = NUMBER_WITH_LITRE_UNIT.exec(line);
      litres = inRange(unit ? toNumber(unit[1]) : lastNumber(line), MAX_LITRES);
    }
    if (amount === null && AMOUNT_WORDS.test(line)) {
      const rupees = NUMBER_AFTER_RUPEES.exec(line);
      amount = inRange(
        rupees ? toNumber(rupees[1]) : lastNumber(line),
        MAX_AMOUNT,
      );
    }
  }

  // 2nd choice: any "3.00 L" or "Rs 796.35" on an unlabelled line
  for (const line of lines) {
    if (litres === null) {
      const unit = NUMBER_WITH_LITRE_UNIT.exec(line);
      if (unit) litres = inRange(toNumber(unit[1]), MAX_LITRES);
    }
    if (amount === null) {
      const rupees = NUMBER_AFTER_RUPEES.exec(line);
      if (rupees) amount = inRange(toNumber(rupees[1]), MAX_AMOUNT);
    }
  }
  return { litres, amount };
}
