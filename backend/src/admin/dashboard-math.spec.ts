// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { RequestStatus } from '../common/enums';
import { countByStatus, requestsPerDay } from './dashboard-math';

const { SEARCHING, ACCEPTED, COMPLETED, CANCELLED, ON_THE_WAY } = RequestStatus;

describe('requestsPerDay (Day 11 admin chart)', () => {
  const dates = ['2026-12-16', '2026-12-17', '2026-12-18'];

  it('adds the statuses of each day and keeps empty days at 0', () => {
    const bars = requestsPerDay(
      [
        { day: '2026-12-16', status: COMPLETED, count: '3' },
        { day: '2026-12-16', status: CANCELLED, count: '1' },
        { day: '2026-12-16', status: ON_THE_WAY, count: '2' },
        { day: '2026-12-18', status: SEARCHING, count: 1 },
      ],
      dates,
    );
    expect(bars).toEqual([
      { date: '2026-12-16', total: 6, completed: 3, cancelled: 1 },
      { date: '2026-12-17', total: 0, completed: 0, cancelled: 0 },
      { date: '2026-12-18', total: 1, completed: 0, cancelled: 0 },
    ]);
  });

  it('ignores a row outside the window', () => {
    const bars = requestsPerDay(
      [{ day: '2026-12-01', status: COMPLETED, count: '9' }],
      dates,
    );
    expect(bars.every((bar) => bar.total === 0)).toBe(true);
  });
});

describe('countByStatus', () => {
  it('lists every status, with 0 for the missing ones', () => {
    expect(
      countByStatus([{ status: ACCEPTED, count: '2' }], [SEARCHING, ACCEPTED]),
    ).toEqual({ SEARCHING: 0, ACCEPTED: 2 });
  });
});
