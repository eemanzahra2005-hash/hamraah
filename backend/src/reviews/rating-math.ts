// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: pure rating maths (no database), so it is easy to unit-test.

// A provider is flagged for the admin when the average is BELOW 3.0 after
// AT LEAST 5 reviews. The minimum stops one angry first review from
// flagging a new provider (1 review of 1★ is an average of 1.0).
export const FLAG_BELOW_AVERAGE = 3.0;
export const FLAG_MIN_REVIEWS = 5;

export interface RatingState {
  ratingAvg: number;
  ratingCount: number;
}

// Adds one new rating to a running average without reading every review:
//   new average = (old average x old count + new rating) / (old count + 1)
// Rounded to 2 decimals because the column is decimal(3,2). The rounding
// error does not grow: each step multiplies the old error by n / (n + 1).
export function addRating(state: RatingState, rating: number): RatingState {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new RangeError('A rating must be a whole number from 1 to 5');
  }
  const ratingCount = state.ratingCount + 1;
  const total = state.ratingAvg * state.ratingCount + rating;
  return {
    ratingAvg: Math.round((total / ratingCount) * 100) / 100,
    ratingCount,
  };
}

export function shouldFlag({ ratingAvg, ratingCount }: RatingState): boolean {
  return ratingCount >= FLAG_MIN_REVIEWS && ratingAvg < FLAG_BELOW_AVERAGE;
}

// "Ayesha Khan" -> "Ayesha": public reviews show the first name only
export const firstName = (name: string | null | undefined) =>
  (name ?? '').trim().split(/\s+/)[0] || 'Customer';
