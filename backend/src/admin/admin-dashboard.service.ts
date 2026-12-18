// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { RequestStatus, SosStatus } from '../common/enums';
import { periodRange, pktDatesBetween } from '../common/period';
import { EarningsService } from '../payments/earnings.service';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import {
  ACTIVE_STATUSES,
  JOB_STATUSES,
} from '../requests/request-state-machine';
import { SosAlert } from '../sos/entities/sos-alert.entity';
import { countByStatus, DayStatusRow, requestsPerDay } from './dashboard-math';

const DAY_MS = 24 * 60 * 60 * 1000;
const CHART_DAYS = 7;
const TOP_PROVIDERS = 5;
// The calendar day in PAKISTAN of a timestamptz column, done by PostgreSQL
// (AT TIME ZONE turns the UTC moment into Pakistan's wall-clock time)
const PKT_DAY = `to_char(request.createdAt AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD')`;

// Day 11: GET /api/admin/dashboard, the ACTIVITY numbers of the admin home
// (GET /api/admin/stats, Day 3/5, stays the ACCOUNT numbers: users,
// approvals, receipts, revenue). Every number is counted by PostgreSQL
// (COUNT / GROUP BY), so the server never loads all the requests.
@Injectable()
export class AdminDashboardService {
  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    @InjectRepository(SosAlert)
    private readonly sosRepo: Repository<SosAlert>,
    private readonly earningsService: EarningsService,
  ) {}

  async getDashboard(now: Date = new Date()) {
    const today = periodRange('today', now).from; // midnight in Pakistan
    const chartFrom = new Date(today.getTime() - (CHART_DAYS - 1) * DAY_MS);
    const monthFrom = periodRange('month', now).from;

    // Independent queries, run at the same time
    const [
      openByStatus,
      completedToday,
      cancelledToday,
      openSos,
      noProviderAvailable,
      dayRows,
      serviceMix,
      topProviders,
      revenueToday,
    ] = await Promise.all([
      this.requestsRepo
        .createQueryBuilder('request')
        .select('request.status', 'status')
        .addSelect('COUNT(*)', 'count')
        .where('request.status IN (:...statuses)', {
          statuses: [...ACTIVE_STATUSES],
        })
        .groupBy('request.status')
        .getRawMany<{ status: RequestStatus; count: string }>(),
      this.requestsRepo.countBy({
        status: RequestStatus.COMPLETED,
        completedAt: MoreThanOrEqual(today),
      }),
      this.requestsRepo.countBy({
        status: RequestStatus.CANCELLED,
        cancelledAt: MoreThanOrEqual(today),
      }),
      this.sosRepo.countBy({ status: SosStatus.OPEN }),
      // Still SEARCHING after every offer was turned down: needs a look
      this.requestsRepo.countBy({
        status: RequestStatus.SEARCHING,
        noProviderAvailable: true,
      }),
      // Requests per Pakistan day and status, for the 7-day chart
      this.requestsRepo
        .createQueryBuilder('request')
        .select(PKT_DAY, 'day')
        .addSelect('request.status', 'status')
        .addSelect('COUNT(*)', 'count')
        .where('request.createdAt >= :from', { from: chartFrom })
        .groupBy(PKT_DAY)
        .addGroupBy('request.status')
        .getRawMany<DayStatusRow>(),
      this.serviceMix(monthFrom),
      this.topProviders(monthFrom),
      this.earningsService.revenueSince(today),
    ]);

    const byStatus = countByStatus(openByStatus, ACTIVE_STATUSES);
    const active = Object.values(byStatus).reduce((sum, n) => sum + n, 0);

    return {
      generatedAt: now,
      requests: {
        active,
        searching: byStatus[RequestStatus.SEARCHING] ?? 0,
        noProviderAvailable,
        inJob: JOB_STATUSES.reduce((sum, status) => sum + byStatus[status], 0),
        byStatus,
        completedToday,
        cancelledToday,
      },
      openSos,
      revenueToday,
      last7Days: requestsPerDay(dayRows, pktDatesBetween(chartFrom, now)),
      serviceMix,
      topProviders,
    };
  }

  // Bookings per service in the last 30 days, most booked first
  private async serviceMix(since: Date) {
    const rows = await this.requestsRepo
      .createQueryBuilder('request')
      .innerJoin('request.serviceType', 'serviceType')
      .select('serviceType.code', 'code')
      .addSelect('serviceType.name', 'name')
      .addSelect('COUNT(*)', 'count')
      .where('request.createdAt >= :since', { since })
      .groupBy('serviceType.code')
      .addGroupBy('serviceType.name')
      .getRawMany<{ code: string; name: string; count: string }>();
    return rows
      .map((row) => ({ ...row, count: Number(row.count) }))
      .sort((a, b) => b.count - a.count);
  }

  // The providers with the most COMPLETED jobs in the last 30 days
  private async topProviders(since: Date) {
    const rows = await this.requestsRepo
      .createQueryBuilder('request')
      .innerJoin('request.provider', 'provider')
      .innerJoin('provider.user', 'providerUser')
      .select('provider.id', 'id')
      .addSelect('providerUser.name', 'name')
      .addSelect('provider.ratingAvg', 'ratingAvg')
      .addSelect('provider.isFlagged', 'isFlagged')
      .addSelect('COUNT(*)', 'completedJobs')
      .where('request.status = :status', { status: RequestStatus.COMPLETED })
      .andWhere('request.completedAt >= :since', { since })
      .groupBy('provider.id')
      .addGroupBy('providerUser.name')
      .getRawMany<{
        id: string;
        name: string;
        ratingAvg: string;
        isFlagged: boolean;
        completedJobs: string;
      }>();
    return rows
      .map((row) => ({
        id: row.id,
        name: row.name,
        ratingAvg: Number(row.ratingAvg),
        isFlagged: row.isFlagged,
        completedJobs: Number(row.completedJobs),
      }))
      .sort(
        (a, b) =>
          b.completedJobs - a.completedJobs || b.ratingAvg - a.ratingAvg,
      )
      .slice(0, TOP_PROVIDERS);
  }
}
