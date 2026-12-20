// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { sortSpec, toCounts } from './list-tools';

// UI round "professional tables": the pure parts of the list helpers
// (countBy itself runs SQL: the e2e block 15 checks it on PostgreSQL)
describe('list-tools', () => {
  describe('toCounts', () => {
    it('turns the GROUP BY rows into numbers, fills missing keys with 0, adds "all"', () => {
      const counts = toCounts(
        [
          { value: 'PENDING', count: '3' }, // PostgreSQL sends COUNT as text
          { value: 'APPROVED', count: 7 },
        ],
        ['PENDING', 'APPROVED', 'REJECTED'],
      );
      expect(counts).toEqual({ PENDING: 3, APPROVED: 7, REJECTED: 0, all: 10 });
    });

    it('numbers as keys (star ratings) become text keys', () => {
      expect(toCounts([{ value: 5, count: '2' }], [1, 2, 3, 4, 5])).toEqual({
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 2,
        all: 2,
      });
    });

    it('skips a NULL group and survives an empty result', () => {
      expect(toCounts([{ value: null, count: '4' }])).toEqual({ all: 0 });
      expect(toCounts([], ['OPEN'])).toEqual({ OPEN: 0, all: 0 });
    });
  });

  describe('sortSpec', () => {
    const columns = { createdAt: 'request.createdAt', price: 'COALESCE(a, b)' };

    it('maps a whitelisted key to its SQL and the order to ASC / DESC', () => {
      expect(sortSpec(columns, 'price', 'asc', 'request.createdAt')).toEqual({
        expression: 'COALESCE(a, b)',
        direction: 'ASC',
        isDefault: false,
      });
    });

    it('newest first when nothing (or an unknown key) is asked for', () => {
      expect(
        sortSpec(columns, undefined, undefined, 'request.createdAt'),
      ).toEqual({
        expression: 'request.createdAt',
        direction: 'DESC',
        isDefault: true,
      });
      expect(
        sortSpec(columns, 'otpCode', 'asc', 'request.createdAt').expression,
      ).toBe('request.createdAt');
    });
  });
});
