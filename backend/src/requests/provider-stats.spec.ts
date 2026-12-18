// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { OfferStatus } from '../common/enums';
import { acceptanceRate, countOffers } from './provider-stats';

describe('provider stats (Day 10)', () => {
  describe('countOffers', () => {
    it('adds the GROUP BY rows up per status (COUNT arrives as text)', () => {
      const counts = countOffers([
        { status: OfferStatus.ACCEPTED, count: '8' },
        { status: OfferStatus.REJECTED, count: 1 },
        { status: OfferStatus.EXPIRED, count: '2' },
        { status: OfferStatus.OFFERED, count: '1' },
      ]);
      expect(counts).toEqual({
        total: 12,
        accepted: 8,
        rejected: 1,
        expired: 2,
        open: 1,
      });
    });

    it('no rows: every count is 0', () => {
      expect(countOffers([])).toEqual({
        total: 0,
        accepted: 0,
        rejected: 0,
        expired: 0,
        open: 0,
      });
    });
  });

  describe('acceptanceRate', () => {
    const counts = (accepted: number, rejected: number, expired: number) => ({
      total: accepted + rejected + expired,
      accepted,
      rejected,
      expired,
      open: 0,
    });

    it('accepted out of the answered and expired offers, in whole percent', () => {
      expect(acceptanceRate(counts(8, 1, 1))).toBe(80);
      expect(acceptanceRate(counts(2, 1, 0))).toBe(67); // 66.67 rounded
    });

    it('an offer left to expire counts against the provider', () => {
      expect(acceptanceRate(counts(1, 0, 1))).toBe(50);
    });

    it('open offers are not counted yet', () => {
      expect(acceptanceRate({ ...counts(1, 0, 0), open: 3, total: 4 })).toBe(
        100,
      );
    });

    it('null when nothing was decided yet (no division by zero)', () => {
      expect(acceptanceRate(counts(0, 0, 0))).toBeNull();
    });
  });
});
