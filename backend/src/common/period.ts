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
