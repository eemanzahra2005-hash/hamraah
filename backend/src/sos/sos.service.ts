// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Paginated } from '../common/dto/pagination-query.dto';
import { SosStatus } from '../common/enums';
import { countBy } from '../common/list-tools';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { EmergencyContactsService } from '../emergency-contacts/emergency-contacts.service';
import {
  LiveUpdatesService,
  SosEvent,
} from '../notifications/live-updates.service';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { ACTIVE_STATUSES } from '../requests/request-state-machine';
import { CreateSosDto, QuerySosDto, ResolveSosDto } from './dto/sos.dto';
import { SosResponseDto } from './dto/sos-responses.dto';
import { SosAlert } from './entities/sos-alert.entity';
import {
  contactMessage,
  EMERGENCY_NUMBERS,
  googleMapsUrl,
} from './sos-messages';

// The JSON shape of one alert, built field by field (no password hash or
// other user columns can leak through the relation)
export function toSosView(row: SosAlert): SosEvent {
  return {
    id: row.id,
    status: row.status,
    lat: row.lat,
    lng: row.lng,
    mapsUrl: googleMapsUrl(row.lat, row.lng),
    message: row.message,
    requestId: row.requestId,
    customer: { id: row.user.id, name: row.user.name, phone: row.user.phone },
    createdAt: row.createdAt,
    resolvedAt: row.resolvedAt,
    resolvedBy: row.resolvedBy
      ? { id: row.resolvedBy.id, name: row.resolvedBy.name }
      : null,
    resolutionNote: row.resolutionNote,
  };
}

// Day 6: the SOS button
@Injectable()
export class SosService {
  constructor(
    @InjectRepository(SosAlert) private readonly sosRepo: Repository<SosAlert>,
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    private readonly contactsService: EmergencyContactsService, // Day 2 module
    private readonly live: LiveUpdatesService, // Day 5: sockets + notifications
  ) {}

  // ---------- POST /api/sos (CUSTOMER) ----------

  // apiBaseUrl: "http://localhost:4000/api", taken from the call itself,
  // so the tracking link also works when the phone uses the laptop's IP.
  async raise(
    user: AuthUser,
    dto: CreateSosDto,
    apiBaseUrl: string,
  ): Promise<SosResponseDto> {
    const request = await this.findRequest(user.id, dto.requestId);
    const isActive =
      request !== null && ACTIVE_STATUSES.includes(request.status);

    // 1. SAVE FIRST: the alert must exist even if a notification fails
    const saved = await this.sosRepo.save(
      this.sosRepo.create({
        userId: user.id,
        lat: dto.lat,
        lng: dto.lng,
        requestId: request?.id ?? null,
        message: dto.message || null, // "" -> null
      }),
    );
    const sos = toSosView(await this.loadOne(saved.id));

    // 2. Tell the admins (socket + notification) and, during a running job,
    //    the partner (pump / workshop) of the provider on that job
    const partnerUserId = isActive
      ? (request.partner?.owner?.id ?? null)
      : null;
    await this.live.sosRaised(sos, partnerUserId);

    // 3. What the customer's screen shows: numbers to call, the location,
    //    the live tracking link, and a ready-made text for each contact
    const shareUrl =
      isActive && request.shareToken
        ? `${apiBaseUrl}/track/${request.shareToken}`
        : null;
    const contacts = await this.contactsService.findMine(user.id);
    return {
      sos,
      emergencyNumbers: EMERGENCY_NUMBERS.map((entry) => ({ ...entry })),
      mapsUrl: sos.mapsUrl,
      shareUrl,
      contactMessages: contacts.map((contact) =>
        contactMessage(contact, {
          userName: user.name,
          mapsUrl: sos.mapsUrl,
          shareUrl,
          message: sos.message,
        }),
      ),
      notified: { admins: true, partner: partnerUserId !== null },
    };
  }

  // The request named in the body (it must be the customer's own: someone
  // else's gives 404, like an id that does not exist), or else the
  // customer's active request, or null.
  // QueryBuilder: shareToken is a hidden column (select: false), so it is
  // added by name, together with only the ids of the partner and its owner.
  private async findRequest(userId: string, requestId?: string) {
    const query = this.requestsRepo
      .createQueryBuilder('request')
      .addSelect('request.shareToken')
      .leftJoin('request.partner', 'partner')
      .leftJoin('partner.owner', 'owner')
      .addSelect(['partner.id', 'owner.id'])
      .where('request.customerId = :userId', { userId });

    if (requestId) {
      const request = await query
        .andWhere('request.id = :requestId', { requestId })
        .getOne();
      if (!request) throw new NotFoundException('Request not found');
      return request;
    }
    return query
      .andWhere('request.status IN (:...active)', { active: ACTIVE_STATUSES })
      .orderBy('request.createdAt', 'DESC')
      .getOne();
  }

  // ---------- GET /api/admin/sos (ADMIN) ----------

  // OPEN alerts first (PostgreSQL sorts an enum in declaration order),
  // newest first inside each group
  async findAll(query: QuerySosDto): Promise<Paginated<SosEvent>> {
    const { page, limit, status } = query;
    // UI round "professional tables": Open / Resolved counts for the chips,
    // and the page (both run at the same time)
    const [counts, [rows, total]] = await Promise.all([
      countBy(
        this.sosRepo.createQueryBuilder('sos'),
        'sos.status',
        Object.values(SosStatus),
      ),
      this.sosRepo.findAndCount({
        where: status ? { status } : {},
        relations: { user: true, resolvedBy: true },
        order: { status: 'ASC', createdAt: 'DESC' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return {
      data: rows.map(toSosView),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      counts,
    };
  }

  // ---------- PATCH /api/admin/sos/:id/resolve (ADMIN) ----------

  // ONE conditional UPDATE ("... WHERE id = $1 AND status = 'OPEN'"):
  // if two admins press Resolve at the same moment, only one row update
  // succeeds; the other gets 409 instead of overwriting the first.
  async resolve(admin: AuthUser, id: string, dto: ResolveSosDto) {
    const result = await this.sosRepo.update(
      { id, status: SosStatus.OPEN },
      {
        status: SosStatus.RESOLVED,
        resolvedAt: new Date(),
        resolvedById: admin.id,
        resolutionNote: dto.note || null,
      },
    );
    if (!result.affected) {
      if (!(await this.sosRepo.existsBy({ id }))) {
        throw new NotFoundException('SOS alert not found');
      }
      throw new ConflictException('This SOS alert is already resolved');
    }
    const sos = toSosView(await this.loadOne(id));
    await this.live.sosResolved(sos);
    return sos;
  }

  private loadOne(id: string) {
    return this.sosRepo.findOneOrFail({
      where: { id },
      relations: { user: true, resolvedBy: true },
    });
  }
}
