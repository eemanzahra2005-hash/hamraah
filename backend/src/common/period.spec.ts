// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: the time windows of the earnings and leaderboard routes.
import { periodRange } from './period';

describe('periodRange', () => {
  // 15 Dec 2026, 02:30 in Pakistan = 14 Dec 2026, 21:30 UTC
  const now = new Date('2026-12-14T21:30:00Z');

  it('"today" starts at midnight in PAKISTAN, not at UTC midnight', () => {
    const { from, to } = periodRange('today', now);
    expect(from.toISOString()).toBe('2026-12-14T19:00:00.000Z'); // 00:00 PKT
    expect(to).toBe(now);
  });

  it('"week" is the last 7 days and "month" the last 30 days', () => {
    expect(periodRange('week', now).from.toISOString()).toBe(
      '2026-12-07T21:30:00.000Z',
    );
    expect(periodRange('month', now).from.toISOString()).toBe(
      '2026-11-14T21:30:00.000Z',
    );
  });
});
