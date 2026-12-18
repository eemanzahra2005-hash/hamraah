// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 11: pure helpers of the admin dashboard (GET /api/admin/dashboard).
// The SQL groups the rows; these functions shape the result for the charts.
// No database here, so the unit test checks them with plain arrays.
import { RequestStatus } from '../common/enums';

// One raw row of "GROUP BY day, status" (PostgreSQL sends COUNT as text)
export interface DayStatusRow {
  day: string; // "2026-12-18" (a Pakistan date)
  status: RequestStatus;
  count: string | number;
}

export interface DayBar {
  date: string;
  total: number; // every request booked that day
  completed: number;
  cancelled: number;
}

// One bar per date, oldest first. A day with no requests is a bar of 0
// (the SQL returns no row for it), so the chart always has 7 bars.
export function requestsPerDay(
  rows: DayStatusRow[],
  dates: string[],
): DayBar[] {
  const bars = new Map<string, DayBar>(
    dates.map((date) => [date, { date, total: 0, completed: 0, cancelled: 0 }]),
  );
  for (const row of rows) {
    const bar = bars.get(row.day);
    if (!bar) continue; // outside the window
    const count = Number(row.count);
    bar.total += count;
    if (row.status === RequestStatus.COMPLETED) bar.completed += count;
    if (row.status === RequestStatus.CANCELLED) bar.cancelled += count;
  }
  return [...bars.values()];
}

// "GROUP BY status" rows -> { SEARCHING: 2, ACCEPTED: 1, ... } with every
// status listed (0 when there was no row)
export function countByStatus(
  rows: { status: RequestStatus; count: string | number }[],
  statuses: readonly RequestStatus[],
): Record<string, number> {
  const counts = Object.fromEntries(statuses.map((status) => [status, 0]));
  for (const row of rows) {
    if (row.status in counts) counts[row.status] = Number(row.count);
  }
  return counts;
}
