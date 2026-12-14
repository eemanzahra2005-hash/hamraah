// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: leaderboard score, ranking order and the weekly badges.
import {
  awardBadges,
  BADGES,
  buildLeaderboard,
  NEUTRAL_PUNCTUALITY,
  ProviderStats,
  punctualityScore,
  scoreProvider,
} from './leaderboard-score';

const stats = (over: Partial<ProviderStats>): ProviderStats => ({
  providerId: 'p',
  name: 'Provider',
  completedJobs: 1,
  ratingAvg: 4,
  ratingCount: 10,
  avgEtaMinutes: 10,
  avgArrivalMinutes: 10,
  ...over,
});

describe('punctualityScore (arrival vs ETA)', () => {
  it('is 1 when on time or early', () => {
    expect(punctualityScore(10, 10)).toBe(1);
    expect(punctualityScore(10, 6)).toBe(1);
  });

  it('is ETA / actual when late (twice as long = 0.5)', () => {
    expect(punctualityScore(10, 20)).toBe(0.5);
    expect(punctualityScore(6, 19)).toBeCloseTo(0.316, 3);
  });

  it('is neutral when the arrival was never measured', () => {
    expect(punctualityScore(null, null)).toBe(NEUTRAL_PUNCTUALITY);
    expect(punctualityScore(10, null)).toBe(NEUTRAL_PUNCTUALITY);
  });
});

describe('scoreProvider (40% jobs + 40% rating + 20% punctuality)', () => {
  it('gives 100 to the busiest, 5-star, on-time provider', () => {
    const { score, parts } = scoreProvider(
      stats({ completedJobs: 4, ratingAvg: 5 }),
      4,
    );
    expect(parts).toEqual({ jobs: 1, rating: 1, punctuality: 1 });
    expect(score).toBe(100);
  });

  it('works out each part from the numbers', () => {
    // jobs 2/4 = 0.5, rating 4/5 = 0.8, late 10 -> 20 min = 0.5
    // 100 x (0.4 x 0.5 + 0.4 x 0.8 + 0.2 x 0.5) = 62
    const { score } = scoreProvider(
      stats({ completedJobs: 2, ratingAvg: 4, avgArrivalMinutes: 20 }),
      4,
    );
    expect(score).toBe(62);
  });

  it('treats "no reviews yet" as a neutral 3 stars, not 0', () => {
    const { parts } = scoreProvider(stats({ ratingAvg: 0, ratingCount: 0 }), 1);
    expect(parts.rating).toBe(0.6);
  });
});

describe('buildLeaderboard', () => {
  const usman = stats({
    providerId: 'usman',
    name: 'Usman',
    completedJobs: 2,
    ratingAvg: 4.8,
    avgEtaMinutes: 4,
    avgArrivalMinutes: 4,
  });
  const arshad = stats({
    providerId: 'arshad',
    name: 'Arshad',
    completedJobs: 1,
    ratingAvg: 4.5,
    avgEtaMinutes: 6,
    avgArrivalMinutes: 5,
  });
  const nasir = stats({
    providerId: 'nasir',
    name: 'Nasir',
    completedJobs: 1,
    ratingAvg: 2.6,
    avgEtaMinutes: 6,
    avgArrivalMinutes: 19,
  });
  const idle = stats({ providerId: 'idle', name: 'Idle', completedJobs: 0 });

  it('ranks by score, best first, and skips providers with no jobs', () => {
    const board = buildLeaderboard([nasir, idle, arshad, usman]);
    expect(board.map((row) => [row.rank, row.providerId])).toEqual([
      [1, 'usman'],
      [2, 'arshad'],
      [3, 'nasir'],
    ]);
  });

  it('breaks a tie by jobs, then rating, then name (stable order)', () => {
    const a = stats({ providerId: 'a', name: 'Bilal', completedJobs: 1 });
    const b = stats({ providerId: 'b', name: 'Adnan', completedJobs: 1 });
    expect(buildLeaderboard([a, b]).map((row) => row.name)).toEqual([
      'Adnan',
      'Bilal',
    ]);
  });

  it('keeps only the top N', () => {
    const many = Array.from({ length: 15 }, (_, i) =>
      stats({ providerId: `p${i}`, name: `P${i}`, completedJobs: i + 1 }),
    );
    expect(buildLeaderboard(many, 10)).toHaveLength(10);
    expect(buildLeaderboard(many, 10)[0].providerId).toBe('p14');
  });
});

describe('awardBadges (one winner per badge)', () => {
  const fast = stats({
    providerId: 'fast',
    name: 'Fast',
    completedJobs: 1,
    ratingAvg: 4.6,
    ratingCount: 30,
    avgArrivalMinutes: 3,
  });
  const star = stats({
    providerId: 'star',
    name: 'Star',
    completedJobs: 1,
    ratingAvg: 4.95,
    ratingCount: 40,
    avgArrivalMinutes: 9,
  });
  const busy = stats({
    providerId: 'busy',
    name: 'Busy',
    completedJobs: 5,
    ratingAvg: 4.2,
    ratingCount: 50,
    avgArrivalMinutes: 8,
  });

  it('gives each badge to the right provider', () => {
    const awards = awardBadges([fast, star, busy]);
    const holder = (badge: string) =>
      awards.find((a) => a.badge === badge)?.providerId;
    expect(holder(BADGES.FASTEST_RESCUER)).toBe('fast');
    expect(holder(BADGES.FIVE_STAR_HERO)).toBe('star');
    expect(holder(BADGES.MOST_JOBS_THIS_WEEK)).toBe('busy');
    expect(awards).toHaveLength(3);
  });

  it('needs at least 4.5 stars from 5 reviews for "5★ Hero"', () => {
    const fewReviews = { ...star, ratingCount: 3 };
    const lowRating = { ...star, providerId: 'low', ratingAvg: 4.4 };
    const awards = awardBadges([fewReviews, lowRating]);
    expect(awards.some((a) => a.badge === BADGES.FIVE_STAR_HERO)).toBe(false);
  });

  it('gives no badges when nobody worked this week', () => {
    expect(awardBadges([{ ...busy, completedJobs: 0 }])).toEqual([]);
  });
});
