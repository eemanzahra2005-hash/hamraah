// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { RequestStatus, ServiceCode } from '../common/enums';
import { periodRange } from '../common/period';
import { QueryLeaderboardDto } from './dto/query-leaderboard.dto';
import {
  awardBadges,
  BADGE_RULES,
  BadgeAward,
  buildLeaderboard,
  ProviderStats,
  SCORE_WEIGHTS,
} from './leaderboard-score';

// The row the SQL returns (PostgreSQL sends numerics as text, so they are
// converted with Number() below)
interface StatsRow {
  providerId: string;
  name: string;
  ratingAvg: string;
  ratingCount: number;
  completedJobs: number;
  avgEtaMinutes: string | null;
  avgArrivalMinutes: string | null;
}

const toNumberOrNull = (value: string | null) =>
  value === null ? null : Number(value);

@Injectable()
export class LeaderboardService {
  constructor(private readonly dataSource: DataSource) {}

  // ---------- GET /api/leaderboard (public) ----------

  async getLeaderboard({ period, service }: QueryLeaderboardDto) {
    const { from, to } = periodRange(period);
    const stats = await this.statsBetween(from, to, service);
    // Badges are WEEKLY and for ALL services, so a provider keeps the same
    // badge whichever filter the visitor picks. Reuse the rows when the
    // visitor already asked for exactly that.
    const weekStats =
      period === 'week' && !service
        ? stats
        : await this.statsBetween(periodRange('week').from, to);
    const badges = awardBadges(weekStats);

    return {
      period,
      service: service ?? null,
      from,
      to,
      weights: SCORE_WEIGHTS,
      badges: badges.map((award) => ({
        ...award,
        rule: BADGE_RULES[award.badge],
      })),
      data: buildLeaderboard(stats).map((row) => ({
        rank: row.rank,
        providerId: row.providerId,
        name: row.name,
        score: row.score,
        completedJobs: row.completedJobs,
        ratingAvg: row.ratingAvg,
        ratingCount: row.ratingCount,
        avgEtaMinutes: row.avgEtaMinutes,
        avgArrivalMinutes: row.avgArrivalMinutes,
        parts: row.parts,
        badges: badgesOf(badges, row.providerId),
      })),
    };
  }

  // ---------- GET /api/providers/me/badges (PROVIDER) ----------

  async getMyBadges(userId: string) {
    const [me] = (await this.dataSource.query(
      `SELECT p.id FROM provider_profiles p WHERE p."userId" = $1`,
      [userId],
    )) as { id: string }[];
    if (!me) {
      throw new NotFoundException(
        'No provider profile is linked to this account',
      );
    }
    const { from, to } = periodRange('week');
    const weekStats = await this.statsBetween(from, to);
    const badges = awardBadges(weekStats);
    const board = buildLeaderboard(weekStats, Number.MAX_SAFE_INTEGER);
    const myRow = board.find((row) => row.providerId === me.id) ?? null;

    return {
      providerId: me.id,
      period: 'week',
      from,
      to,
      badges: badges
        .filter((award) => award.providerId === me.id)
        .map(({ badge, value }) => ({
          badge,
          value,
          rule: BADGE_RULES[badge],
        })),
      // Where I stand this week (null if I completed no job in 7 days)
      thisWeek: myRow
        ? {
            rank: myRow.rank,
            outOf: board.length,
            score: myRow.score,
            completedJobs: myRow.completedJobs,
            avgArrivalMinutes: myRow.avgArrivalMinutes,
            parts: myRow.parts,
          }
        : null,
      // Every badge and who holds it now, so the app can show "to win it, beat X"
      allBadges: badges.map(({ badge, name, value }) => ({
        badge,
        holder: name,
        value,
        rule: BADGE_RULES[badge],
      })),
    };
  }

  // ---------- The SQL ----------

  // One row per provider who COMPLETED at least one job in [from, to).
  // The arrival time comes from the request's timeline (Day 4 history):
  //   arrival = ARRIVED time - ON_THE_WAY time (or ACCEPTED if the rider
  //   never pressed ON_THE_WAY), compared with etaMinutes we promised.
  // ON_THE_WAY first because a fuel rider waits for the customer's prepayment
  // after ACCEPTED, and that wait is not the rider's fault.
  // A LATERAL subquery reads the timeline of each request in the outer query.
  private async statsBetween(
    from: Date,
    to: Date,
    service?: ServiceCode,
  ): Promise<ProviderStats[]> {
    const params: unknown[] = [RequestStatus.COMPLETED, from, to];
    let serviceFilter = '';
    if (service) {
      params.push(service);
      serviceFilter = `AND st.code = $${params.length}`;
    }
    const rows = (await this.dataSource.query(
      `
      SELECT
        p.id                                   AS "providerId",
        u.name                                 AS "name",
        p."ratingAvg"                          AS "ratingAvg",
        p."ratingCount"                        AS "ratingCount",
        COUNT(r.id)::int                       AS "completedJobs",
        ROUND(AVG(r."etaMinutes") FILTER (WHERE t.arrived IS NOT NULL AND t.started IS NOT NULL AND r."etaMinutes" IS NOT NULL), 1)
                                               AS "avgEtaMinutes",
        ROUND(AVG(EXTRACT(EPOCH FROM (t.arrived - t.started)) / 60)
              FILTER (WHERE t.arrived IS NOT NULL AND t.started IS NOT NULL AND r."etaMinutes" IS NOT NULL), 1)
                                               AS "avgArrivalMinutes"
      FROM service_requests r
      JOIN provider_profiles p ON p.id = r."providerId"
      JOIN users u             ON u.id = p."userId"
      JOIN service_types st    ON st.id = r."serviceTypeId"
      LEFT JOIN LATERAL (
        SELECT
          MIN(h."createdAt") FILTER (WHERE h.status = 'ARRIVED') AS arrived,
          COALESCE(
            MIN(h."createdAt") FILTER (WHERE h.status = 'ON_THE_WAY'),
            MIN(h."createdAt") FILTER (WHERE h.status = 'ACCEPTED')
          ) AS started
        FROM request_status_history h
        WHERE h."requestId" = r.id
      ) t ON true
      WHERE r.status = $1
        AND r."completedAt" >= $2
        AND r."completedAt" <  $3
        AND u."isActive" = true
        ${serviceFilter}
      GROUP BY p.id, u.name
      `,
      params,
    )) as StatsRow[];

    return rows.map((row) => ({
      providerId: row.providerId,
      name: row.name,
      completedJobs: Number(row.completedJobs),
      ratingAvg: Number(row.ratingAvg),
      ratingCount: Number(row.ratingCount),
      avgEtaMinutes: toNumberOrNull(row.avgEtaMinutes),
      avgArrivalMinutes: toNumberOrNull(row.avgArrivalMinutes),
    }));
  }
}

const badgesOf = (awards: BadgeAward[], providerId: string) =>
  awards.filter((a) => a.providerId === providerId).map((a) => a.badge);
