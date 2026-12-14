// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: the leaderboard maths. Pure functions (no database), so the score
// and the badges can be unit-tested with hand-made numbers.

// The score is out of 100 and has three parts:
//   40% completed jobs  (compared with the busiest provider on the board)
//   40% average rating  (out of 5 stars)
//   20% punctuality     (did they arrive within the ETA we promised?)
// Jobs and rating weigh the most because they are what customers feel;
// punctuality is smaller because traffic is not fully in the rider's hands.
export const SCORE_WEIGHTS = { jobs: 0.4, rating: 0.4, punctuality: 0.2 };

// No reviews yet / no measured arrival: a neutral middle value, so a new
// provider is neither pushed up nor punished for missing data.
export const NEUTRAL_RATING = 3.0;
export const NEUTRAL_PUNCTUALITY = 0.5;

export const LEADERBOARD_SIZE = 10;

export const BADGES = {
  FASTEST_RESCUER: 'Fastest Rescuer',
  FIVE_STAR_HERO: '5★ Hero',
  MOST_JOBS_THIS_WEEK: 'Most Jobs this Week',
} as const;
export type BadgeName = (typeof BADGES)[keyof typeof BADGES];

export const BADGE_RULES: Record<BadgeName, string> = {
  [BADGES.FASTEST_RESCUER]:
    'Lowest average arrival time this week (from setting off to ARRIVED)',
  [BADGES.FIVE_STAR_HERO]:
    'Highest average rating among providers who worked this week (at least 4.5 from 5 or more reviews)',
  [BADGES.MOST_JOBS_THIS_WEEK]: 'Most completed jobs in the last 7 days',
};
export const HERO_MIN_RATING = 4.5;
export const HERO_MIN_REVIEWS = 5;

// One provider's numbers for the chosen period (from the SQL query)
export interface ProviderStats {
  providerId: string;
  name: string;
  completedJobs: number;
  ratingAvg: number;
  ratingCount: number;
  avgEtaMinutes: number | null; // what we promised
  avgArrivalMinutes: number | null; // what really happened
}

export interface ScoreParts {
  jobs: number; // 0 - 1
  rating: number; // 0 - 1
  punctuality: number; // 0 - 1
}

export interface LeaderboardRow extends ProviderStats {
  rank: number;
  score: number; // 0 - 100
  parts: ScoreParts;
}

export interface BadgeAward {
  badge: BadgeName;
  providerId: string;
  name: string;
  value: string; // why they won, e.g. "11.5 min average arrival"
}

const round = (value: number, decimals: number) =>
  Math.round(value * 10 ** decimals) / 10 ** decimals;

// On time or early = 1. Late = promised / actual, e.g. ETA 10 min but
// arrived in 20 min = 0.5. Never below 0 or above 1.
export function punctualityScore(
  avgEtaMinutes: number | null,
  avgArrivalMinutes: number | null,
): number {
  if (avgEtaMinutes === null || avgArrivalMinutes === null) {
    return NEUTRAL_PUNCTUALITY;
  }
  if (avgArrivalMinutes <= avgEtaMinutes) return 1;
  return Math.max(0, Math.min(1, avgEtaMinutes / avgArrivalMinutes));
}

export function scoreProvider(
  stats: ProviderStats,
  maxJobs: number,
): { score: number; parts: ScoreParts } {
  const rating = stats.ratingCount > 0 ? stats.ratingAvg : NEUTRAL_RATING;
  const parts: ScoreParts = {
    jobs: maxJobs > 0 ? Math.min(1, stats.completedJobs / maxJobs) : 0,
    rating: Math.max(0, Math.min(1, rating / 5)),
    punctuality: punctualityScore(stats.avgEtaMinutes, stats.avgArrivalMinutes),
  };
  const score =
    100 *
    (SCORE_WEIGHTS.jobs * parts.jobs +
      SCORE_WEIGHTS.rating * parts.rating +
      SCORE_WEIGHTS.punctuality * parts.punctuality);
  return {
    score: round(score, 1),
    parts: {
      jobs: round(parts.jobs, 3),
      rating: round(parts.rating, 3),
      punctuality: round(parts.punctuality, 3),
    },
  };
}

// Highest score first. Ties: more jobs, then better rating, then name, so
// the order is the same on every call (no random jumping on refresh).
export function buildLeaderboard(
  stats: ProviderStats[],
  size = LEADERBOARD_SIZE,
): LeaderboardRow[] {
  const active = stats.filter((s) => s.completedJobs > 0);
  const maxJobs = Math.max(0, ...active.map((s) => s.completedJobs));
  return active
    .map((s) => ({ ...s, ...scoreProvider(s, maxJobs) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.completedJobs - a.completedJobs ||
        b.ratingAvg - a.ratingAvg ||
        a.name.localeCompare(b.name),
    )
    .slice(0, size)
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

// Picks ONE winner per badge, or nobody when no one qualifies.
// "best" returns a negative number when a should come before b.
function winner(
  stats: ProviderStats[],
  qualifies: (s: ProviderStats) => boolean,
  best: (a: ProviderStats, b: ProviderStats) => number,
): ProviderStats | null {
  const sorted = stats
    .filter(qualifies)
    .sort((a, b) => best(a, b) || a.name.localeCompare(b.name));
  return sorted[0] ?? null;
}

// The three weekly badges, worked out from the LAST 7 DAYS of all services
export function awardBadges(weekStats: ProviderStats[]): BadgeAward[] {
  const worked = weekStats.filter((s) => s.completedJobs > 0);
  const awards: BadgeAward[] = [];

  const fastest = winner(
    worked,
    (s) => s.avgArrivalMinutes !== null,
    (a, b) =>
      (a.avgArrivalMinutes as number) - (b.avgArrivalMinutes as number) ||
      b.completedJobs - a.completedJobs,
  );
  if (fastest) {
    awards.push({
      badge: BADGES.FASTEST_RESCUER,
      providerId: fastest.providerId,
      name: fastest.name,
      value: `${round(fastest.avgArrivalMinutes as number, 1)} min average arrival`,
    });
  }

  const hero = winner(
    worked,
    (s) => s.ratingCount >= HERO_MIN_REVIEWS && s.ratingAvg >= HERO_MIN_RATING,
    (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount,
  );
  if (hero) {
    awards.push({
      badge: BADGES.FIVE_STAR_HERO,
      providerId: hero.providerId,
      name: hero.name,
      value: `${hero.ratingAvg.toFixed(2)} average from ${hero.ratingCount} reviews`,
    });
  }

  const busiest = winner(
    worked,
    () => true,
    (a, b) => b.completedJobs - a.completedJobs || b.ratingAvg - a.ratingAvg,
  );
  if (busiest) {
    awards.push({
      badge: BADGES.MOST_JOBS_THIS_WEEK,
      providerId: busiest.providerId,
      name: busiest.name,
      value: `${busiest.completedJobs} completed job${busiest.completedJobs === 1 ? '' : 's'}`,
    });
  }
  return awards;
}
