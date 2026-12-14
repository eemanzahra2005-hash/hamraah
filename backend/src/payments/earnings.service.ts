// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, EntityManager, Repository } from 'typeorm';
import { SettingKey } from '../common/enums';
import { fromPaisa, toPaisa } from '../common/money';
import { Period, periodRange } from '../common/period';
import { PartnersService } from '../partners/partners.service';
import { ProvidersService } from '../providers/providers.service';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { SettingsService } from '../settings/settings.service';
import { splitEarning, totalEarnings } from './commission';
import { Earning } from './entities/earning.entity';
import { Payment } from './entities/payment.entity';
import { fuelCostOf, isFullyPaid } from './payment-rules';

// The newest jobs listed under the totals
const RECENT_JOBS = 50;

// Day 5: provider earnings and platform commission
@Injectable()
export class EarningsService {
  constructor(
    @InjectRepository(Earning)
    private readonly earningsRepo: Repository<Earning>,
    private readonly settingsService: SettingsService,
    private readonly providersService: ProvidersService,
    private readonly partnersService: PartnersService,
  ) {}

  // ---------- Creating (inside a payment transaction) ----------

  // Called at the end of every transaction that can make a request fully
  // paid (wallet payment, gateway success, cash confirmed). If the request
  // is COMPLETED and fully paid, the earning + commission row is created.
  // INSERT ... ON CONFLICT DO NOTHING on the UNIQUE requestId: calling it
  // twice (or from two places at once) still creates ONE row.
  async recordIfFullyPaid(
    manager: EntityManager,
    requestId: string,
    at: Date = new Date(),
  ): Promise<boolean> {
    const request = await manager.findOne(ServiceRequest, {
      where: { id: requestId },
      relations: { serviceType: true },
    });
    if (!request?.providerId) return false;
    const payments = await manager.find(Payment, { where: { requestId } });
    const snapshot = {
      status: request.status,
      serviceCode: request.serviceType.code,
      priceEstimate: request.priceEstimate,
      finalPrice: request.finalPrice,
      priceBreakdown: request.priceBreakdown,
    };
    if (!isFullyPaid(snapshot, payments)) return false;

    const percent = await this.settingsService.getNumber(
      SettingKey.PLATFORM_COMMISSION_PERCENT,
    );
    const split = splitEarning(
      request.finalPrice ?? request.priceEstimate ?? 0,
      fuelCostOf(request.priceBreakdown),
      percent,
    );
    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(Earning)
      .values({
        requestId,
        providerId: request.providerId,
        partnerId: request.partnerId,
        serviceCode: request.serviceType.code,
        ...split,
        earnedAt: at,
      })
      .orIgnore()
      .execute();
    // RETURNING gives one row when it was inserted, none on a conflict
    return Array.isArray(result.raw) && result.raw.length > 0;
  }

  // ---------- GET /api/providers/me/earnings?period= ----------

  async forProvider(userId: string, period: Period) {
    const provider = await this.providersService.getMine(userId);
    const { from, to } = periodRange(period);
    const rows = await this.earningsRepo.find({
      where: { providerId: provider.id, earnedAt: Between(from, to) },
      order: { earnedAt: 'DESC' },
    });
    const totals = totalEarnings(rows);

    return {
      period,
      from,
      to,
      totals: {
        jobs: totals.jobs,
        serviceAmount: totals.serviceAmount, // what customers paid for my work
        commissionAmount: totals.commissionAmount, // Hamraah's share
        netEarnings: totals.providerAmount, // mine
        fuelCollected: totals.fuelAmount, // fuel money that belongs to the pump
      },
      byService: this.groupBy(rows, (row) => row.serviceCode).map(
        ([service, list]) => ({
          service,
          jobs: list.length,
          netEarnings: totalEarnings(list).providerAmount,
        }),
      ),
      jobs: rows.slice(0, RECENT_JOBS).map((row) => ({
        requestId: row.requestId,
        service: row.serviceCode,
        earnedAt: row.earnedAt,
        serviceAmount: row.serviceAmount,
        commissionPercent: row.commissionPercent,
        commissionAmount: row.commissionAmount,
        netEarnings: row.providerAmount,
      })),
    };
  }

  // ---------- GET /api/partners/me/earnings?period= ----------

  // The earnings of MY riders / mechanics, one line per provider, and the
  // fuel sold through them (that money belongs to the pump)
  async forPartner(ownerId: string, period: Period) {
    const partner = await this.partnersService.getMine(ownerId);
    const { from, to } = periodRange(period);
    const rows = await this.earningsRepo.find({
      where: { partnerId: partner.id, earnedAt: Between(from, to) },
      relations: { provider: { user: true } },
      order: { earnedAt: 'DESC' },
    });
    const totals = totalEarnings(rows);

    return {
      period,
      from,
      to,
      partner: { id: partner.id, businessName: partner.businessName },
      totals: {
        jobs: totals.jobs,
        fuelSales: totals.fuelAmount,
        serviceAmount: totals.serviceAmount,
        commissionAmount: totals.commissionAmount,
        providersEarnings: totals.providerAmount,
      },
      providers: this.groupBy(rows, (row) => row.providerId)
        .map(([providerId, list]) => {
          const sum = totalEarnings(list);
          return {
            providerId,
            name: list[0].provider.user.name,
            jobs: sum.jobs,
            fuelSold: sum.fuelAmount,
            serviceAmount: sum.serviceAmount,
            netEarnings: sum.providerAmount,
          };
        })
        .sort((a, b) => toPaisa(b.netEarnings) - toPaisa(a.netEarnings)),
    };
  }

  // ---------- GET /api/admin/stats (revenue) ----------

  // SUM in SQL (one row back, not every earning): all time and last 30 days
  async revenue() {
    const [allTime, last30Days, percent] = await Promise.all([
      this.sums(),
      this.sums(periodRange('month').from),
      this.settingsService.getNumber(SettingKey.PLATFORM_COMMISSION_PERCENT),
    ]);
    return { commissionPercent: percent, allTime, last30Days };
  }

  private async sums(since?: Date) {
    const qb = this.earningsRepo
      .createQueryBuilder('earning')
      .select('COUNT(*)', 'paidJobs')
      .addSelect('COALESCE(SUM(earning.grossAmount), 0)', 'grossVolume')
      .addSelect('COALESCE(SUM(earning.fuelAmount), 0)', 'fuelSales')
      .addSelect('COALESCE(SUM(earning.serviceAmount), 0)', 'serviceFees')
      .addSelect(
        'COALESCE(SUM(earning.commissionAmount), 0)',
        'platformRevenue',
      )
      .addSelect(
        'COALESCE(SUM(earning.providerAmount), 0)',
        'providerEarnings',
      );
    if (since) qb.where('earning.earnedAt >= :since', { since });
    const row = await qb.getRawOne<Record<string, string>>();
    // PostgreSQL returns COUNT and SUM as text ("1149.55"), hence Number()
    const value = (key: string) => fromPaisa(toPaisa(Number(row?.[key] ?? 0)));
    return {
      paidJobs: Number(row?.paidJobs ?? 0),
      grossVolume: value('grossVolume'),
      fuelSales: value('fuelSales'),
      serviceFees: value('serviceFees'),
      platformRevenue: value('platformRevenue'),
      providerEarnings: value('providerEarnings'),
    };
  }

  // [[key, rows], ...] in the order the keys first appear
  private groupBy<K>(rows: Earning[], keyOf: (row: Earning) => K) {
    const groups = new Map<K, Earning[]>();
    for (const row of rows) {
      const key = keyOf(row);
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    return [...groups.entries()];
  }
}
