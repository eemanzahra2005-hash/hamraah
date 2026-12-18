// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: the time windows of the earnings and leaderboard routes.
// A pure function (the "now" is a parameter), so it is easy to unit test.
import { PKT_UTC_OFFSET_HOURS } from '../pricing/pricing.constants';

export const PERIODS = ['today', 'week', 'month'] as const;
export type Period = (typeof PERIODS)[number];

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// today = since midnight in Pakistan (not UTC midnight, which is 05:00 PKT)
// week  = the last 7 days, month = the last 30 days. Rolling windows, so the
//         numbers do not drop to zero every Monday or on the 1st.
export function periodRange(
  period: Period,
  now: Date = new Date(),
): { from: Date; to: Date } {
  if (period === 'today') {
    // Move the clock to Pakistan time, cut it to the date, then move back
    const pkt = new Date(now.getTime() + PKT_UTC_OFFSET_HOURS * HOUR_MS);
    const midnightPkt =
      Date.UTC(pkt.getUTCFullYear(), pkt.getUTCMonth(), pkt.getUTCDate()) -
      PKT_UTC_OFFSET_HOURS * HOUR_MS;
    return { from: new Date(midnightPkt), to: now };
  }
  const days = period === 'week' ? 7 : 30;
  return { from: new Date(now.getTime() - days * DAY_MS), to: now };
}

// Day 10: the calendar date in PAKISTAN of a moment, as "2026-12-18".
// 18 Dec 21:00 UTC is already 19 Dec 02:00 in Pakistan, so it belongs to the
// 19th: the earnings chart puts a late-night job on the day the rider worked.
export function pktDateKey(date: Date): string {
  const pkt = new Date(date.getTime() + PKT_UTC_OFFSET_HOURS * HOUR_MS);
  return pkt.toISOString().slice(0, 10);
}

// Day 10: every Pakistan date from `from` to `to`, oldest first, so a day
// with no jobs still gets a bar (of height 0) in the chart.
// "week" (a rolling 7 days) touches 8 calendar dates: both ends included.
export function pktDatesBetween(from: Date, to: Date): string[] {
  const dates: string[] = [];
  const last = pktDateKey(to);
  let day = pktDateKey(from);
  // Walk one day at a time in UTC (date strings, so no time zone surprises)
  while (day <= last) {
    dates.push(day);
    const next = new Date(`${day}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    day = next.toISOString().slice(0, 10);
  }
  return dates;
}
