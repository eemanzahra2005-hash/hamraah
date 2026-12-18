// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: how the money of a paid job is split between the partner pump
// (fuel), Hamraah (commission) and the provider. A pure function, so the
// unit tests can check the maths without a database.
import { InternalServerErrorException } from '@nestjs/common';
import { fromPaisa, toPaisa } from '../common/money';
import { pktDateKey } from '../common/period';

export interface EarningSplit {
  grossAmount: number; // what the customer paid in the end
  fuelAmount: number; // the fuel itself: sold at the pump price, no commission
  serviceAmount: number; // gross - fuel
  commissionPercent: number;
  commissionAmount: number; // Hamraah's share of the service part
  providerAmount: number; // the provider's share of the service part
}

// Example (10%): fuel job of PKR 1,149.55 with PKR 796.35 of fuel
//   service    = 1,149.55 - 796.35 = 353.20
//   commission = 10% of 353.20     =  35.32
//   provider   = 353.20 - 35.32    = 317.88
// In paisa, so commission + provider is ALWAYS exactly the service part
// (the provider gets whatever is left after rounding the commission).
export function splitEarning(
  grossAmount: number,
  fuelAmount: number,
  commissionPercent: number,
): EarningSplit {
  if (
    !Number.isFinite(commissionPercent) ||
    commissionPercent < 0 ||
    commissionPercent > 100
  ) {
    // The admin-editable setting is broken: a server problem, not the user's
    throw new InternalServerErrorException(
      `PLATFORM_COMMISSION_PERCENT must be between 0 and 100 (it is ${commissionPercent})`,
    );
  }
  const fuelPaisa = Math.min(toPaisa(fuelAmount), toPaisa(grossAmount));
  const servicePaisa = toPaisa(grossAmount) - fuelPaisa;
  const commissionPaisa = Math.round((servicePaisa * commissionPercent) / 100);

  return {
    grossAmount: fromPaisa(toPaisa(grossAmount)),
    fuelAmount: fromPaisa(fuelPaisa),
    serviceAmount: fromPaisa(servicePaisa),
    commissionPercent,
    commissionAmount: fromPaisa(commissionPaisa),
    providerAmount: fromPaisa(servicePaisa - commissionPaisa),
  };
}

// The totals of many earnings (the earnings routes), added in paisa
export function totalEarnings(
  rows: Pick<
    EarningSplit,
    | 'grossAmount'
    | 'fuelAmount'
    | 'serviceAmount'
    | 'commissionAmount'
    | 'providerAmount'
  >[],
) {
  const add = (key: keyof (typeof rows)[number]) =>
    fromPaisa(rows.reduce((sum, row) => sum + toPaisa(row[key]), 0));
  return {
    jobs: rows.length,
    grossAmount: add('grossAmount'),
    fuelAmount: add('fuelAmount'),
    serviceAmount: add('serviceAmount'),
    commissionAmount: add('commissionAmount'),
    providerAmount: add('providerAmount'),
  };
}

// Day 10: the earnings chart, one bar per Pakistan date.
// dates = every day of the period (pktDatesBetween), so days without jobs
// are 0 and the bars line up; each job is added to the date it was earned.
export function dailyEarnings(
  rows: { earnedAt: Date; providerAmount: number }[],
  dates: string[],
): { date: string; jobs: number; netEarnings: number }[] {
  const byDate = new Map(dates.map((date) => [date, { jobs: 0, paisa: 0 }]));
  for (const row of rows) {
    const day = byDate.get(pktDateKey(row.earnedAt));
    if (!day) continue; // outside the period (cannot happen with Between)
    day.jobs += 1;
    day.paisa += toPaisa(row.providerAmount);
  }
  return dates.map((date) => {
    const day = byDate.get(date) as { jobs: number; paisa: number };
    return { date, jobs: day.jobs, netEarnings: fromPaisa(day.paisa) };
  });
}

// Day 11: the PARTNER's chart, one bar per Pakistan date. Like
// dailyEarnings, but a pump owner also wants the fuel sold that day and
// Hamraah's commission, so the bar can be split. Added in paisa.
export function dailyPartnerTotals(
  rows: {
    earnedAt: Date;
    fuelAmount: number;
    commissionAmount: number;
    providerAmount: number;
  }[],
  dates: string[],
): {
  date: string;
  jobs: number;
  fuelSales: number;
  commissionAmount: number;
  providersEarnings: number;
}[] {
  const empty = () => ({ jobs: 0, fuel: 0, commission: 0, providers: 0 });
  const byDate = new Map(dates.map((date) => [date, empty()]));
  for (const row of rows) {
    const day = byDate.get(pktDateKey(row.earnedAt));
    if (!day) continue;
    day.jobs += 1;
    day.fuel += toPaisa(row.fuelAmount);
    day.commission += toPaisa(row.commissionAmount);
    day.providers += toPaisa(row.providerAmount);
  }
  return dates.map((date) => {
    const day = byDate.get(date) ?? empty();
    return {
      date,
      jobs: day.jobs,
      fuelSales: fromPaisa(day.fuel),
      commissionAmount: fromPaisa(day.commission),
      providersEarnings: fromPaisa(day.providers),
    };
  });
}
