// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import type { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import type { SortOrder } from './dto/pagination-query.dto';

// UI round "professional tables": two helpers shared by every list
// (requests, users, approvals, reviews, SOS).

// ---------- 1. Faceted counts ----------
// The filter chips show how many rows each value has: "All 74 ·
// Searching 3 · Completed 41". Those numbers must follow the OTHER filters
// (search box, service, dates) but not the chip's own filter, otherwise
// picking "Completed" would make every other chip 0. ("Faceted search":
// each facet is counted with all filters except itself.)
//
// So the caller passes its query builder BEFORE adding the chip's own
// WHERE. clone() copies the joins and WHERE conditions; select() replaces
// the columns; GROUP BY gives one row per value:
//   SELECT request.status AS value, COUNT(DISTINCT request.id) AS count
//   FROM ... WHERE <search, service, dates> GROUP BY request.status
// COUNT(DISTINCT id): a one-to-many join (a provider's services) repeats a
// row, and each one must be counted once. orderBy() with no argument and
// the undefined paging remove the ORDER BY / LIMIT of the page query.
export async function countBy<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  column: string,
  keys: readonly (string | number)[] = [],
): Promise<Record<string, number>> {
  const rows = await qb
    .clone()
    .select(column, 'value')
    .addSelect(`COUNT(DISTINCT ${qb.alias}.id)`, 'count')
    .groupBy(column)
    .orderBy()
    .skip(undefined)
    .take(undefined)
    .offset(undefined)
    .limit(undefined)
    .getRawMany<{ value: string | number | null; count: string | number }>();
  return toCounts(rows, keys);
}

// Pure part (unit-tested): raw rows -> { PENDING: 3, APPROVED: 7, all: 10 }.
// PostgreSQL returns COUNT as text (it can be larger than a JS number), so
// it is converted with Number(). Every expected key is present (0 when no
// row has it), so the frontend never shows "undefined"; `all` is the sum.
export function toCounts(
  rows: { value: string | number | null; count: string | number }[],
  keys: readonly (string | number)[] = [],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const key of keys) counts[String(key)] = 0;
  let all = 0;
  for (const row of rows) {
    if (row.value === null) continue;
    const count = Number(row.count) || 0;
    counts[String(row.value)] = (counts[String(row.value)] ?? 0) + count;
    all += count;
  }
  counts.all = all;
  return counts;
}

// ---------- 2. Sorting ----------
// ?sort=price&order=asc -> the SQL expression to ORDER BY and its
// direction. `columns` is the list's whitelist (sort key -> expression);
// an unknown key cannot happen (the DTO's @IsIn refused it with 400), but
// the fallback keeps the newest rows first anyway.
export function sortSpec(
  columns: Record<string, string>,
  sort: string | undefined,
  order: SortOrder | undefined,
  fallback: string,
): { expression: string; direction: 'ASC' | 'DESC'; isDefault: boolean } {
  const expression = (sort && columns[sort]) || fallback;
  return {
    expression,
    direction: order === 'asc' ? 'ASC' : 'DESC',
    isDefault: expression === fallback,
  };
}
