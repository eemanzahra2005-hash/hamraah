// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 10: the numbers on the provider's dashboard that come from the offers
// (GET /api/providers/me/stats). Plain functions, so they are easy to unit
// test without a database.
import { OfferStatus } from '../common/enums';

export interface OfferCounts {
  total: number; // every offer I received in the period
  accepted: number;
  rejected: number;
  expired: number; // no answer in 45 s (or withdrawn: the customer cancelled)
  open: number; // still waiting for my answer right now
}

// The SQL answers one row per status ("GROUP BY status"), and PostgreSQL
// sends COUNT(*) as text, hence Number(). Statuses with no row stay 0.
export function countOffers(
  rows: { status: OfferStatus; count: number | string }[],
): OfferCounts {
  const counts: OfferCounts = {
    total: 0,
    accepted: 0,
    rejected: 0,
    expired: 0,
    open: 0,
  };
  for (const row of rows) {
    const count = Number(row.count) || 0;
    counts.total += count;
    if (row.status === OfferStatus.ACCEPTED) counts.accepted += count;
    if (row.status === OfferStatus.REJECTED) counts.rejected += count;
    if (row.status === OfferStatus.EXPIRED) counts.expired += count;
    if (row.status === OfferStatus.OFFERED) counts.open += count;
  }
  return counts;
}

// Acceptance rate in whole percent: accepted / (accepted + rejected + expired).
// An OPEN offer is not counted yet (the provider still has time to answer).
// null = no answered offers, so there is no rate (the app shows "—", not 0%).
// Example: 8 accepted, 1 rejected, 1 expired -> 8 / 10 = 80
export function acceptanceRate(counts: OfferCounts): number | null {
  const decided = counts.accepted + counts.rejected + counts.expired;
  if (decided === 0) return null;
  return Math.round((counts.accepted / decided) * 100);
}
