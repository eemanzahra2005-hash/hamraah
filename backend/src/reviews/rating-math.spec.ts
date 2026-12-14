// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: the running rating average and the low-rating flag.
import { addRating, firstName, shouldFlag } from './rating-math';

describe('addRating', () => {
  it('starts the average with the first review', () => {
    expect(addRating({ ratingAvg: 0, ratingCount: 0 }, 4)).toEqual({
      ratingAvg: 4,
      ratingCount: 1,
    });
  });

  it('adds to a running average: (4.8 x 126 + 5) / 127', () => {
    expect(addRating({ ratingAvg: 4.8, ratingCount: 126 }, 5)).toEqual({
      ratingAvg: 4.8, // 4.8016 rounded to 2 decimals
      ratingCount: 127,
    });
    expect(addRating({ ratingAvg: 2.7, ratingCount: 11 }, 2)).toEqual({
      ratingAvg: 2.64, // (29.7 + 2) / 12 = 2.6417
      ratingCount: 12,
    });
  });

  it('gives the same result as averaging all ratings at once', () => {
    const ratings = [5, 4, 1, 3, 5, 2, 4];
    let state = { ratingAvg: 0, ratingCount: 0 };
    for (const r of ratings) state = addRating(state, r);
    const exact = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    expect(state.ratingCount).toBe(7);
    expect(Math.abs(state.ratingAvg - exact)).toBeLessThanOrEqual(0.01);
  });

  it('refuses a rating outside 1-5 or with decimals', () => {
    for (const bad of [0, 6, 4.5]) {
      expect(() => addRating({ ratingAvg: 4, ratingCount: 1 }, bad)).toThrow(
        RangeError,
      );
    }
  });
});

describe('shouldFlag (below 3.0 after at least 5 reviews)', () => {
  it('flags a low average once there are 5 reviews', () => {
    expect(shouldFlag({ ratingAvg: 2.99, ratingCount: 5 })).toBe(true);
    expect(shouldFlag({ ratingAvg: 2.7, ratingCount: 11 })).toBe(true);
  });

  it('does not flag with fewer than 5 reviews (one angry first review)', () => {
    expect(shouldFlag({ ratingAvg: 1, ratingCount: 4 })).toBe(false);
  });

  it('does not flag at exactly 3.0 or above', () => {
    expect(shouldFlag({ ratingAvg: 3, ratingCount: 50 })).toBe(false);
    expect(shouldFlag({ ratingAvg: 4.8, ratingCount: 126 })).toBe(false);
  });
});

describe('firstName (public reviews)', () => {
  it('shows only the first name', () => {
    expect(firstName('Ayesha Khan')).toBe('Ayesha');
    expect(firstName('  Ali   Raza ')).toBe('Ali');
    expect(firstName(null)).toBe('Customer');
  });
});
