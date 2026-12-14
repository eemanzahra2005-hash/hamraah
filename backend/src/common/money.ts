// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: money maths in PAISA (1 PKR = 100 paisa).
// JavaScript numbers are binary floating point, so 0.1 + 0.2 is
// 0.30000000000000004 and 353.25 x 10 / 100 is 35.324999... Turning rupees
// into whole paisa first, doing the maths on integers and turning the result
// back into rupees avoids those errors: wallet balances and commissions are
// always exact to the paisa.

// 265.45 -> 26545. Prices are stored with 2 decimals, so this is exact.
export const toPaisa = (rupees: number): number => Math.round(rupees * 100);

// 26545 -> 265.45
export const fromPaisa = (paisa: number): number => paisa / 100;

// a + b and a - b without floating point errors
export const addMoney = (a: number, b: number): number =>
  fromPaisa(toPaisa(a) + toPaisa(b));
export const subtractMoney = (a: number, b: number): number =>
  fromPaisa(toPaisa(a) - toPaisa(b));

// x percent of an amount, rounded to the paisa: 10% of 353.25 = 35.33
export const percentOf = (amount: number, percent: number): number =>
  fromPaisa(Math.round((toPaisa(amount) * percent) / 100));

// 1149.5 -> "PKR 1,149.50" (invoices and messages)
export const formatPkr = (rupees: number): string =>
  `PKR ${rupees.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
