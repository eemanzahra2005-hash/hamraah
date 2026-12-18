// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: the time windows of the earnings and leaderboard routes.
import { periodRange, pktDateKey, pktDatesBetween } from './period';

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

// Day 10: the days of the earnings chart
describe('pktDateKey / pktDatesBetween', () => {
  it('a late-night job belongs to the PAKISTAN date (UTC + 5)', () => {
    expect(pktDateKey(new Date('2026-12-18T18:59:00Z'))).toBe('2026-12-18');
    expect(pktDateKey(new Date('2026-12-18T19:00:00Z'))).toBe('2026-12-19');
  });

  it('every date from the first to the last, both included, oldest first', () => {
    const now = new Date('2026-12-14T21:30:00Z'); // 15 Dec in Pakistan
    const { from, to } = periodRange('week', now);
    const dates = pktDatesBetween(from, to);
    expect(dates).toHaveLength(8); // a rolling 7 days touches 8 dates
    expect(dates[0]).toBe('2026-12-08');
    expect(dates.at(-1)).toBe('2026-12-15');
  });

  it('"today" is one date, and the month crosses into the next one', () => {
    const now = new Date('2026-12-14T21:30:00Z');
    expect(pktDatesBetween(periodRange('today', now).from, now)).toEqual([
      '2026-12-15',
    ]);
    expect(
      pktDatesBetween(
        new Date('2026-11-29T00:00:00Z'),
        new Date('2026-12-02T00:00:00Z'),
      ),
    ).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
  });
});
