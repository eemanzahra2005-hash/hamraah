// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Paginated } from '../common/dto/pagination-query.dto';
import { ReceiptCheckStatus, Role, VerificationStatus } from '../common/enums';
import { countBy } from '../common/list-tools';
import { applyVerificationDecision } from '../common/verification';
import { Partner } from '../partners/entities/partner.entity';
import { EarningsService } from '../payments/earnings.service';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { assertProviderCanWork } from '../providers/provider-rules';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { User } from '../users/entities/user.entity';
import {
  QueryAdminPartnersDto,
  QueryAdminProvidersDto,
} from './dto/query-admin.dto';
import { VerifyDto } from './dto/verify.dto';

// The values the approval chips count (Pending, Approved, Rejected)
const VERIFICATION_STATUSES = Object.values(VerificationStatus);

// Response of GET /api/admin/stats
export interface AdminStats {
  usersByRole: Record<Role, number>;
  totalUsers: number;
  pendingApprovals: { partners: number; providers: number; total: number };
  providersOnline: number;
  // Day 5
  flaggedProviders: number;
  fuelReceipts: Record<ReceiptCheckStatus, number>;
  revenue: Awaited<ReturnType<EarningsService['revenue']>>;
}

// Everything the admin dashboard needs: approval lists, decisions, stats
@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Partner)
    private readonly partnersRepo: Repository<Partner>,
    @InjectRepository(ProviderProfile)
    private readonly providersRepo: Repository<ProviderProfile>,
    // Day 5: fuel receipt counts and platform revenue on the dashboard
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    private readonly earningsService: EarningsService,
  ) {}

  // ---------- Lists ----------

  // GET /api/admin/partners?status=PENDING&page=1&limit=10
  async findPartners(
    query: QueryAdminPartnersDto,
  ): Promise<Paginated<Partner>> {
    const { page, limit, status } = query;
    const qb = this.partnersRepo
      .createQueryBuilder('partner')
      .leftJoin('partner.owner', 'owner')
      .addSelect([
        'owner.id',
        'owner.name',
        'owner.email',
        'owner.phone',
        'owner.isActive',
      ])
      .leftJoin('partner.verifiedBy', 'verifiedBy')
      .addSelect(['verifiedBy.id', 'verifiedBy.name'])
      // Day 11: the services the business says it offers (approval screen)
      .leftJoinAndSelect('partner.services', 'service')
      // Adds "providerIds" to each partner: the ids of its riders / mechanics
      // (loaded through the one-to-many Partner.providers relation)
      .loadRelationIdAndMap('partner.providerIds', 'partner.providers')
      .orderBy('partner.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    // UI round "professional tables": businesses per status for the chips
    // (Pending 2 · Approved 9 ...), counted before the status filter
    const counts = await countBy(
      qb,
      'partner.verificationStatus',
      VERIFICATION_STATUSES,
    );
    if (status) {
      qb.andWhere('partner.verificationStatus = :status', { status });
    }

    const [data, total] = await qb.getManyAndCount();
    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      counts,
    };
  }

  // GET /api/admin/providers?status=PENDING&service=FUEL&page=1&limit=10
  // The admin sees everything, CNIC number and document included.
  async findProviders(
    query: QueryAdminProvidersDto,
  ): Promise<Paginated<ProviderProfile>> {
    const { page, limit, status, service, flagged } = query;
    const qb = this.providersRepo
      .createQueryBuilder('provider')
      .leftJoin('provider.user', 'user')
      .addSelect([
        'user.id',
        'user.name',
        'user.email',
        'user.phone',
        'user.city',
        'user.isActive',
      ])
      .leftJoin('provider.partner', 'partner')
      .addSelect([
        'partner.id',
        'partner.businessName',
        'partner.type',
        'partner.verificationStatus',
      ])
      .leftJoinAndSelect('provider.services', 'service')
      .leftJoin('provider.verifiedBy', 'verifiedBy')
      .addSelect(['verifiedBy.id', 'verifiedBy.name'])
      .orderBy('provider.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    if (flagged !== undefined) {
      // Day 5: ?flagged=true -> low-rated providers, worst rating first
      qb.andWhere('provider.isFlagged = :flagged', { flagged });
      if (flagged) qb.orderBy('provider.ratingAvg', 'ASC');
    }
    if (service) {
      // Filter on a second join, so each provider still shows ALL its services
      qb.innerJoin('provider.services', 'wanted', 'wanted.code = :service', {
        service,
      });
    }
    // UI round: providers per status with the service / flag filters, but
    // not the status filter itself (COUNT DISTINCT: the services join
    // repeats a provider once per service)
    const counts = await countBy(
      qb,
      'provider.verificationStatus',
      VERIFICATION_STATUSES,
    );
    if (status) {
      qb.andWhere('provider.verificationStatus = :status', { status });
    }

    const [data, total] = await qb.getManyAndCount();
    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      counts,
    };
  }

  // ---------- Decisions ----------

  // PATCH /api/admin/partners/:id/verify
  async verifyPartner(admin: AuthUser, id: string, dto: VerifyDto) {
    const partner = await this.partnersRepo.findOneBy({ id });
    if (!partner) {
      throw new NotFoundException('Partner not found');
    }

    applyVerificationDecision(partner, dto, admin); // status + who + when (+ reason)
    const saved = await this.partnersRepo.save(partner);

    // Riders and mechanics cannot work for a rejected business: take them offline
    if (dto.status === VerificationStatus.REJECTED) {
      await this.providersRepo.update({ partner: { id } }, { isOnline: false });
    }
    return saved;
  }

  // PATCH /api/admin/providers/:id/verify
  async verifyProvider(admin: AuthUser, id: string, dto: VerifyDto) {
    const provider = await this.providersRepo.findOne({
      where: { id },
      relations: { user: true, partner: true, services: true },
    });
    if (!provider) {
      throw new NotFoundException('Provider not found');
    }

    // Approval logic: a fuel rider can only be approved once their petrol
    // pump is approved (400 "...is not approved yet"), and nobody can be
    // approved to work for a business that is not approved.
    if (dto.status === VerificationStatus.APPROVED) {
      assertProviderCanWork(
        provider.services.map((service) => service.code),
        provider.partner,
      );
    }

    applyVerificationDecision(provider, dto, admin);
    if (dto.status === VerificationStatus.REJECTED) {
      provider.isOnline = false; // a rejected provider stops receiving jobs at once
    }
    return this.providersRepo.save(provider);
  }

  // ---------- Dashboard numbers ----------

  // GET /api/admin/stats
  async getStats(): Promise<AdminStats> {
    // SELECT role, COUNT(*) FROM users GROUP BY role
    const rows = await this.usersRepo
      .createQueryBuilder('user')
      .select('user.role', 'role')
      .addSelect('COUNT(*)', 'count')
      .groupBy('user.role')
      .getRawMany<{ role: Role; count: string }>();

    // Every role is listed, with 0 when there are no users with it.
    // COUNT comes back from PostgreSQL as text ("12"), hence Number().
    const usersByRole = Object.fromEntries(
      Object.values(Role).map((role) => [role, 0]),
    ) as Record<Role, number>;
    for (const row of rows) {
      usersByRole[row.role] = Number(row.count);
    }

    // Independent counts, run at the same time
    const [
      pendingPartners,
      pendingProviders,
      providersOnline,
      flaggedProviders,
      fuelReceipts,
      revenue,
    ] = await Promise.all([
      this.partnersRepo.countBy({
        verificationStatus: VerificationStatus.PENDING,
      }),
      this.providersRepo.countBy({
        verificationStatus: VerificationStatus.PENDING,
      }),
      this.providersRepo.countBy({
        isOnline: true,
        verificationStatus: VerificationStatus.APPROVED,
      }),
      this.providersRepo.countBy({ isFlagged: true }),
      this.countFuelReceipts(),
      this.earningsService.revenue(),
    ]);

    return {
      usersByRole,
      totalUsers: Object.values(usersByRole).reduce((sum, n) => sum + n, 0),
      pendingApprovals: {
        partners: pendingPartners,
        providers: pendingProviders,
        total: pendingPartners + pendingProviders,
      },
      providersOnline,
      flaggedProviders,
      fuelReceipts,
      revenue,
    };
  }

  // Day 5: { MATCH: 12, MISMATCH: 1, UNREADABLE: 2 }. ->> reads one field
  // of the JSONB column as text, so PostgreSQL can group by it.
  private async countFuelReceipts() {
    const rows = await this.requestsRepo
      .createQueryBuilder('request')
      .select(`request.receiptCheck ->> 'status'`, 'status')
      .addSelect('COUNT(*)', 'count')
      .where('request.receiptCheck IS NOT NULL')
      .groupBy(`request.receiptCheck ->> 'status'`)
      .getRawMany<{ status: ReceiptCheckStatus; count: string }>();
    const counts = Object.fromEntries(
      Object.values(ReceiptCheckStatus).map((status) => [status, 0]),
    ) as Record<ReceiptCheckStatus, number>;
    for (const row of rows) counts[row.status] = Number(row.count);
    return counts;
  }
}
