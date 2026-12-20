// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Brackets,
  DataSource,
  In,
  QueryFailedError,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Paginated } from '../common/dto/pagination-query.dto';
import {
  OfferStatus,
  RequestStatus,
  Role,
  ServiceCode,
  SettingKey,
} from '../common/enums';
import { countBy, sortSpec } from '../common/list-tools';
import { formatPkr } from '../common/money';
import { GeoPoint } from '../geo/geo.service';
import { LiveUpdatesService } from '../notifications/live-updates.service';
import { PartnersService } from '../partners/partners.service';
import { PaymentsService } from '../payments/payments.service';
import { PRICING_STRATEGY } from '../pricing/pricing.constants';
import type { PricingStrategy } from '../pricing/pricing-strategy.interface';
import { ProvidersService } from '../providers/providers.service';
import { ROUTING_SERVICE } from '../routing/routing.constants';
import type { RoutingService } from '../routing/routing-service.interface';
import { ServiceTypesService } from '../service-types/service-types.service';
import { SettingsService } from '../settings/settings.service';
import { UsersService } from '../users/users.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import {
  DispatchService,
  QUOTE_LIMIT,
  rankCandidates,
  SEARCH_RADIUS_KM,
} from './dispatch.service';
import { CreateRequestDto } from './dto/create-request.dto';
import {
  QueryAdminRequestsDto,
  QueryJobsDto,
  QueryRequestsDto,
} from './dto/query-requests.dto';
import { QuoteRequestDto } from './dto/quote-request.dto';
import { QuoteResponseDto } from './dto/request-responses.dto';
import { RequestOffer } from './entities/request-offer.entity';
import { RequestStatusHistory } from './entities/request-status-history.entity';
import {
  RequestDetails,
  ServiceRequest,
} from './entities/service-request.entity';
import { addHistory, changeStatus } from './request-history';
import { assertDetailsFitVehicle } from './request-rules';
import {
  ACTIVE_STATUSES,
  cancellationFeeApplies,
  isCancellable,
} from './request-state-machine';
import { toLiveMapItem } from './live-map';
import {
  buildPriceInput,
  generateOtp,
  generateShareToken,
  MAX_OTP_ATTEMPTS,
} from './request-utils';
import {
  RequestViewer,
  toHistoryView,
  toOfferAdminView,
  toRequestSummary,
  toRequestView,
  viewerOf,
  ViewerIds,
} from './request-view';

const ONE_ACTIVE_REQUEST_MESSAGE =
  'You already have an active request. Cancel it or wait until it is completed before booking another one.';

// "2026-12-15" -> midnight in Pakistan (UTC+5); a full ISO time is kept as is
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
function parseDate(value: string, endOfDay = false): Date {
  if (!DATE_ONLY.test(value)) return new Date(value);
  const start = new Date(`${value}T00:00:00+05:00`);
  return endOfDay ? new Date(start.getTime() + 24 * 60 * 60 * 1000) : start;
}

// UI round "professional tables": ?sort= name -> the SQL it orders by.
// price = the final price once known, else the estimate (COALESCE takes the
// first value that is not NULL), so a finished and a running job compare
// by what the customer actually pays.
const REQUEST_SORT_SQL: Record<string, string> = {
  createdAt: 'request.createdAt',
  status: 'request.status', // PostgreSQL sorts an enum in its declared order = the flow order
  price: 'COALESCE(request.finalPrice, request.priceEstimate)',
  service: 'serviceType.name',
  customer: 'customer.name',
  provider: 'providerUser.name',
};

// The values the status chips count (every RequestStatus; 0 when none)
const ALL_STATUSES = Object.values(RequestStatus);

// "#1B9D6BCD" or "1b9d6bcd-4f..." = the start of a request id (searched as
// a prefix of the UUID's text)
const ID_PREFIX = /^#?([0-9a-f]{4,8}(?:-[0-9a-f-]{0,27})?)$/i;

// PostgreSQL error 23505 = a unique index refused the row
function isUniqueViolation(error: unknown) {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string } | undefined)?.code === '23505'
  );
}

// What prepare() returns: everything checked and ready to price
interface PreparedRequest {
  vehicle: Awaited<ReturnType<VehiclesService['findOwnedVehicle']>>;
  serviceType: Awaited<ReturnType<ServiceTypesService['findActiveByCode']>>;
  details: RequestDetails;
  origin: GeoPoint;
}

// The customer side of service requests (quote, book, follow, cancel) and
// the read-only lists for partners and admins. The provider side is in
// ProviderJobsService, the offers and timers in DispatchService.
@Injectable()
export class RequestsService {
  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    @InjectRepository(RequestStatusHistory)
    private readonly historyRepo: Repository<RequestStatusHistory>,
    @InjectRepository(RequestOffer)
    private readonly offersRepo: Repository<RequestOffer>,
    private readonly dataSource: DataSource,
    private readonly dispatch: DispatchService,
    private readonly vehiclesService: VehiclesService,
    private readonly serviceTypesService: ServiceTypesService,
    private readonly usersService: UsersService,
    private readonly providersService: ProvidersService,
    private readonly partnersService: PartnersService,
    private readonly settingsService: SettingsService,
    // Day 5: refunds when cancelling, and live updates after each change
    private readonly paymentsService: PaymentsService,
    private readonly liveUpdates: LiveUpdatesService,
    // Custom providers, injected by token (see PricingModule / RoutingModule)
    @Inject(PRICING_STRATEGY) private readonly pricing: PricingStrategy,
    @Inject(ROUTING_SERVICE) private readonly routing: RoutingService,
  ) {}

  // ---------- POST /api/requests/quote (CUSTOMER) ----------

  // "Who can come, how soon, and for how much?" Nothing is saved.
  async quote(
    customerId: string,
    dto: QuoteRequestDto,
  ): Promise<QuoteResponseDto> {
    const { vehicle, serviceType, details, origin } = await this.prepare(
      customerId,
      dto,
    );
    const candidates = rankCandidates(
      await this.dispatch.findCandidates(serviceType.code, origin),
    ).slice(0, QUOTE_LIMIT);

    const quotedAt = new Date();
    const providers = await Promise.all(
      candidates.map(async ({ provider, route }) => ({
        providerId: provider.id,
        name: provider.user.name,
        vehicleType: provider.vehicleType,
        ratingAvg: provider.ratingAvg,
        ratingCount: provider.ratingCount,
        distanceKm: route.distanceKm,
        etaMinutes: route.durationMinutes,
        routeSource: route.source,
        partner: provider.partner
          ? {
              id: provider.partner.id,
              businessName: provider.partner.businessName,
              type: provider.partner.type,
            }
          : null,
        // FUEL: the rider's partner pump, where the fuel comes from
        pump:
          serviceType.code === ServiceCode.FUEL && provider.partner
            ? {
                id: provider.partner.id,
                businessName: provider.partner.businessName,
                area: provider.partner.area,
                address: provider.partner.address,
                lat: provider.partner.lat,
                lng: provider.partner.lng,
              }
            : undefined,
        price: await this.pricing.calculate(
          buildPriceInput(serviceType, details, route.distanceKm, quotedAt),
        ),
      })),
    );

    return {
      service: { code: serviceType.code, name: serviceType.name },
      vehicle: {
        id: vehicle.id,
        make: vehicle.spec.make,
        model: vehicle.spec.model,
        fuelType: vehicle.spec.fuelType,
        plateNumber: vehicle.plateNumber,
      },
      details,
      quotedAt,
      radiusKm: SEARCH_RADIUS_KM,
      providers,
      message:
        providers.length > 0
          ? `${providers.length} provider(s) can help you. Book with POST /api/requests; the price is fixed when you book.`
          : `No ${serviceType.name} provider is available within ${SEARCH_RADIUS_KM} km right now. Please try again in a few minutes.`,
    };
  }

  // ---------- POST /api/requests (CUSTOMER) ----------

  // REQUESTED -> SEARCHING in one transaction, then the first offer
  async create(user: AuthUser, dto: CreateRequestDto) {
    await this.assertNoActiveRequest(user.id);
    const { serviceType, vehicle, details, origin } = await this.prepare(
      user.id,
      dto,
    );

    const preferredId = dto.preferredProviderId ?? null;
    const candidates = rankCandidates(
      await this.dispatch.findCandidates(serviceType.code, origin, {
        keepProviderId: preferredId,
      }),
      preferredId,
    );
    const first = candidates[0];
    // The price for the provider who will be asked first. If nobody is
    // available now, it is set later by the first offer (after a retry).
    const price = first
      ? await this.pricing.calculate(
          buildPriceInput(serviceType, details, first.route.distanceKm),
        )
      : null;
    const customer = await this.usersService.findById(user.id);
    const searchNote =
      preferredId && first?.provider.id !== preferredId
        ? 'Your chosen provider is not available, so the nearest provider is asked instead'
        : 'Looking for the best provider nearby';

    let requestId: string;
    try {
      requestId = await this.dataSource.transaction(async (manager) => {
        const request = manager.create(ServiceRequest, {
          customerId: user.id,
          vehicle: { id: vehicle.id },
          serviceType: { id: serviceType.id },
          preferredProviderId: preferredId,
          details,
          lat: dto.lat,
          lng: dto.lng,
          address: dto.address,
          city: customer?.city ?? 'Islamabad',
          status: RequestStatus.REQUESTED,
          priceBreakdown: price?.breakdown ?? null,
          priceEstimate: price?.total ?? null,
          otpCode: generateOtp(), // shown only to the customer
          shareToken: generateShareToken(), // the public tracking link
        });
        await manager.save(request);
        await addHistory(
          manager,
          request.id,
          RequestStatus.REQUESTED,
          user.id,
          `${serviceType.name} requested`,
        );
        await changeStatus(
          manager,
          request,
          RequestStatus.SEARCHING,
          null,
          searchNote,
        );
        return request.id;
      });
    } catch (error) {
      // Two bookings at the same moment: the partial unique index refused
      // the second one, so it gets the same friendly 409
      if (isUniqueViolation(error)) {
        throw new ConflictException(ONE_ACTIVE_REQUEST_MESSAGE);
      }
      throw error;
    }

    // After the commit, so the offer can see the saved request
    await this.dispatch.offerNext(requestId, candidates);
    await this.liveUpdates.requestStatusChanged(requestId, searchNote);
    return this.findOneFor(user, requestId);
  }

  // ---------- Reading ----------

  // GET /api/requests/my (CUSTOMER), newest first
  // UI round: also ?service=&from=&to= (QueryJobsDto), for the date presets
  // (Today / 7 days / 30 days) of the customer's list
  findMine(customerId: string, query: QueryJobsDto) {
    const qb = this.listQuery().andWhere('request.customerId = :customerId', {
      customerId,
    });
    this.applyJobFilters(qb, query);
    return this.paginate(qb, query, 'CUSTOMER');
  }

  // GET /api/requests/:id: the owner, the assigned provider, that
  // provider's partner or an admin; each sees what their role may see
  async findOneFor(user: AuthUser, id: string) {
    const request = await this.loadFull(id);
    const viewer = await this.viewerFor(request, user);
    const secrets =
      viewer === 'CUSTOMER' ? await this.loadSecrets(id) : undefined;
    const dispatch =
      request.status === RequestStatus.SEARCHING && viewer === 'CUSTOMER'
        ? await this.dispatch.dispatchInfo(request)
        : undefined;
    return toRequestView(request, viewer, { secrets, dispatch });
  }

  // GET /api/requests/:id/history: same access rule as findOneFor
  async historyFor(user: AuthUser, id: string) {
    const request = await this.requestsRepo.findOne({
      where: { id },
      select: { id: true, customerId: true, providerId: true, partnerId: true },
    });
    if (!request) throw new NotFoundException('Request not found');
    await this.viewerFor(request, user);
    return toHistoryView(await this.loadHistory(id));
  }

  // ---------- Customer actions ----------

  // POST /api/requests/:id/cancel: until the work starts (IN_PROGRESS)
  // Day 5: money already paid (the fuel) goes back to the wallet in the
  // SAME transaction as the cancel: both happen, or neither.
  async cancel(user: AuthUser, id: string, reason: string) {
    const refunded = await this.cancelRequest(id, user, reason, 'CUSTOMER');
    return { ...(await this.findOneFor(user, id)), refundedToWallet: refunded };
  }

  // Day 11: POST /api/admin/requests/:id/cancel, for a STUCK request (e.g.
  // a provider who stopped answering). Same state machine as the customer
  // (no cancelling once IN_PROGRESS), but never a fee: it is not the
  // customer's fault. Paid fuel is refunded to the wallet as usual.
  async cancelByAdmin(admin: AuthUser, id: string, reason: string) {
    const refunded = await this.cancelRequest(id, admin, reason, 'ADMIN');
    return { ...(await this.findOneForAdmin(id)), refundedToWallet: refunded };
  }

  // The cancel itself, shared by the customer and the admin (one copy of
  // the rules). Returns the amount refunded to the customer's wallet.
  private async cancelRequest(
    id: string,
    actor: AuthUser,
    reason: string,
    by: 'CUSTOMER' | 'ADMIN',
  ): Promise<number> {
    const { withdrawnOfferIds, refund, note } =
      await this.dataSource.transaction(async (manager) => {
        // Locked, so a provider cannot accept while we are cancelling
        const request = await manager.findOne(ServiceRequest, {
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!request) throw new NotFoundException('Request not found');
        if (by === 'CUSTOMER' && request.customerId !== actor.id) {
          throw new ForbiddenException('You can only cancel your own requests');
        }
        if (!isCancellable(request.status)) {
          throw new ConflictException(
            request.status === RequestStatus.IN_PROGRESS
              ? 'The work has already started, so this request cannot be cancelled'
              : `A ${request.status} request cannot be cancelled`,
          );
        }

        // The fee is charged once a provider has accepted and set off for you.
        // Waived if the OTP got locked: the person at the door could not prove
        // who they were, so cancelling is not the customer's fault.
        // Day 11: also waived when an admin cancels.
        const otpLocked = request.otpAttempts >= MAX_OTP_ATTEMPTS;
        const fee =
          by === 'CUSTOMER' &&
          cancellationFeeApplies(request.status) &&
          !otpLocked
            ? await this.settingsService.getNumber(SettingKey.CANCELLATION_FEE)
            : 0;

        // A provider who was still deciding loses the offer
        const open = await manager.find(RequestOffer, {
          where: { requestId: id, status: OfferStatus.OFFERED },
          select: { id: true },
        });
        if (open.length > 0) {
          await manager.update(
            RequestOffer,
            { requestId: id, status: OfferStatus.OFFERED },
            { status: OfferStatus.EXPIRED, respondedAt: new Date() },
          );
        }

        // Day 5: PAID -> REFUNDED to the wallet; uncollected cash -> FAILED
        const refund = await this.paymentsService.refundForCancellation(
          manager,
          id,
        );

        const why =
          by === 'ADMIN' ? `Cancelled by Hamraah support: ${reason}` : reason;
        request.cancellationReason = why;
        request.cancellationFee = fee;
        request.cancelledAt = new Date();
        const note =
          (fee > 0 ? `${why} (cancellation fee PKR ${fee})` : why) +
          (refund.refunded > 0
            ? `. ${formatPkr(refund.refunded)} refunded to the wallet.`
            : '');
        await changeStatus(
          manager,
          request,
          RequestStatus.CANCELLED,
          actor.id,
          note,
        );
        return {
          withdrawnOfferIds: open.map((offer) => offer.id),
          refund,
          note,
        };
      });

    withdrawnOfferIds.forEach((offerId) => this.dispatch.cancelExpiry(offerId));
    // After the commit: tell the provider, the customer's other screens...
    await this.paymentsService.announce(id, refund.changed);
    await this.liveUpdates.requestStatusChanged(id, note);
    return refund.refunded;
  }

  // POST /api/requests/:id/retry: after "no provider available"
  async retry(user: AuthUser, id: string) {
    await this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(ServiceRequest, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!request) throw new NotFoundException('Request not found');
      if (request.customerId !== user.id) {
        throw new ForbiddenException('You can only retry your own requests');
      }
      if (request.status !== RequestStatus.SEARCHING) {
        throw new ConflictException(
          `Only a SEARCHING request can search again (this one is ${request.status})`,
        );
      }
      if (!request.noProviderAvailable) {
        throw new ConflictException(
          'Still searching: wait until the current offer is answered',
        );
      }

      // A new round: up to 3 more offers
      request.noProviderAvailable = false;
      request.dispatchRound += 1;
      await manager.save(request);
      await addHistory(
        manager,
        id,
        RequestStatus.SEARCHING,
        user.id,
        `Searching again (round ${request.dispatchRound})`,
      );
    });

    await this.dispatch.offerNext(id);
    return this.findOneFor(user, id);
  }

  // ---------- Partner and admin ----------

  // GET /api/partners/me/requests: jobs done by MY riders / mechanics
  // Day 11: also ?service=&from=&to= (QueryJobsDto), for the partner portal
  async findForPartner(ownerId: string, query: QueryJobsDto) {
    const partner = await this.partnersService.getMine(ownerId);
    const qb = this.listQuery().andWhere('request.partnerId = :partnerId', {
      partnerId: partner.id,
    });
    this.applyJobFilters(qb, query);
    return this.paginate(qb, query, 'PARTNER');
  }

  // Day 10: GET /api/providers/me/jobs?status=&search=&page=&limit=
  // The jobs assigned to me (accepted at some point), newest first. Same
  // list query, filters and search box as the customer's and partner's lists.
  async findForProvider(userId: string, query: QueryJobsDto) {
    const provider = await this.providersService.getMine(userId);
    const qb = this.listQuery().andWhere('request.providerId = :providerId', {
      providerId: provider.id,
    });
    this.applyJobFilters(qb, query); // Day 11: ?service= now works (was 400)
    return this.paginate(qb, query, 'PROVIDER');
  }

  // GET /api/admin/requests?status=&service=&from=&to=
  findForAdmin(query: QueryAdminRequestsDto) {
    const qb = this.listQuery();
    this.applyJobFilters(qb, query);
    // Day 5: ?receipt=MISMATCH. ->> reads one field of the JSONB column as
    // text (PostgreSQL), so no extra column is needed for the filter.
    if (query.receipt) {
      qb.andWhere(`request.receiptCheck ->> 'status' = :receipt`, {
        receipt: query.receipt,
      });
    }
    return this.paginate(qb, query, 'ADMIN');
  }

  // GET /api/admin/requests/:id: everything, with the timeline and offers
  async findOneForAdmin(id: string) {
    const request = await this.loadFull(id);
    const [history, offers, dispatch] = await Promise.all([
      this.loadHistory(id),
      this.offersRepo.find({
        where: { requestId: id },
        relations: { provider: { user: true } },
        order: { createdAt: 'ASC' },
      }),
      request.status === RequestStatus.SEARCHING
        ? this.dispatch.dispatchInfo(request)
        : Promise.resolve(undefined),
    ]);
    return {
      ...toRequestView(request, 'ADMIN', { dispatch }),
      history: toHistoryView(history),
      offers: toOfferAdminView(offers),
    };
  }

  // Day 11: GET /api/admin/requests/live: every OPEN request (searching or
  // being worked on), with the points the admin's live map needs: where the
  // customer is and where the provider is now. Oldest first, so a request
  // that has waited long is easy to spot. At most 200 (a map, not a report).
  async findLiveForAdmin() {
    const rows = await this.requestsRepo.find({
      where: { status: In([...ACTIVE_STATUSES]) },
      relations: {
        serviceType: true,
        customer: true,
        provider: { user: true },
      },
      order: { createdAt: 'ASC' },
      take: 200,
    });
    const now = new Date();
    return rows.map((row) => toLiveMapItem(row, now));
  }

  // ---------- Helpers ----------

  // Checks shared by quote and create:
  // 1. the vehicle is mine (404 / 403)   2. the service is switched on (400)
  // 3. the details fit the vehicle (fuel type, tank size, tyre position)
  // 4. TOWING: road distance to the drop-off, used in the price
  private async prepare(
    customerId: string,
    dto: QuoteRequestDto,
  ): Promise<PreparedRequest> {
    const vehicle = await this.vehiclesService.findOwnedVehicle(
      customerId,
      dto.vehicleId,
    );
    const serviceType = await this.serviceTypesService.findActiveByCode(
      dto.serviceCode,
    );

    // Copy the DTO class instance into a PLAIN object for the JSONB column
    // (dropping the class on purpose; towDistanceKm is added below)
    const details: RequestDetails = Object.assign({}, dto.details);
    assertDetailsFitVehicle(serviceType.code, details, vehicle);

    const origin = { lat: dto.lat, lng: dto.lng };
    if (serviceType.code === ServiceCode.TOWING) {
      const [tow] = await this.routing.routesTo([origin], {
        lat: details.dropOffLat as number,
        lng: details.dropOffLng as number,
      });
      details.towDistanceKm = tow.distanceKm;
    }
    return { vehicle, serviceType, details, origin };
  }

  private async assertNoActiveRequest(customerId: string) {
    const active = await this.requestsRepo.findOne({
      where: { customerId, status: In([...ACTIVE_STATUSES]) },
      select: { id: true, status: true },
    });
    if (active) {
      throw new ConflictException(
        `${ONE_ACTIVE_REQUEST_MESSAGE} (request ${active.id} is ${active.status})`,
      );
    }
  }

  // Who is asking? 403 if they may not see this request.
  // Day 9: public, so live tracking (GET /requests/:id/route) uses the
  // very same rule instead of a copy of it.
  async viewerFor(
    request: Pick<ServiceRequest, 'customerId' | 'providerId' | 'partnerId'>,
    user: AuthUser,
  ): Promise<RequestViewer> {
    const mine: ViewerIds = {};
    if (user.role === Role.PROVIDER) {
      mine.providerId = (await this.providersService.findByUser(user.id))?.id;
    } else if (user.role === Role.PARTNER) {
      mine.partnerId = (await this.partnersService.findByOwner(user.id))?.id;
    }
    const viewer = viewerOf(request, user, mine);
    if (!viewer) {
      throw new ForbiddenException(
        "Only the request's customer, its provider, that provider's partner or an admin can see it",
      );
    }
    return viewer;
  }

  private async loadFull(id: string) {
    const request = await this.requestsRepo.findOne({
      where: { id },
      relations: {
        customer: true,
        vehicle: { spec: true },
        serviceType: true,
        provider: { user: true },
        partner: true,
      },
    });
    if (!request) throw new NotFoundException('Request not found');
    return request;
  }

  // The hidden columns (select: false) must be asked for by name
  private async loadSecrets(id: string) {
    const row = await this.requestsRepo.findOne({
      where: { id },
      select: { id: true, otpCode: true, shareToken: true },
    });
    return {
      otpCode: row?.otpCode ?? null,
      shareToken: row?.shareToken ?? null,
    };
  }

  // Oldest first. Rows written in the same transaction (REQUESTED and
  // SEARCHING) share a timestamp, so the status order breaks the tie
  // (PostgreSQL sorts an enum in the order its values were declared).
  private loadHistory(requestId: string) {
    return this.historyRepo.find({
      where: { request: { id: requestId } },
      relations: { changedBy: true },
      order: { createdAt: 'ASC', status: 'ASC' },
    });
  }

  // Day 11: ?service=&from=&to= on any job list (provider, partner, admin).
  // A date without a time is a whole day in Pakistan time (parseDate).
  private applyJobFilters(
    qb: SelectQueryBuilder<ServiceRequest>,
    query: QueryJobsDto,
  ) {
    if (query.service) {
      qb.andWhere('serviceType.code = :service', { service: query.service });
    }
    const from = query.from ? parseDate(query.from) : undefined;
    const to = query.to ? parseDate(query.to, true) : undefined;
    if (from && to && from >= to) {
      throw new BadRequestException('from must be before to');
    }
    if (from) qb.andWhere('request.createdAt >= :from', { from });
    if (to) qb.andWhere('request.createdAt < :to', { to });
  }

  // The base query of every list, with only the columns a list shows
  private listQuery() {
    return this.requestsRepo
      .createQueryBuilder('request')
      .innerJoinAndSelect('request.serviceType', 'serviceType')
      .innerJoinAndSelect('request.vehicle', 'vehicle')
      .innerJoinAndSelect('vehicle.spec', 'spec')
      .innerJoin('request.customer', 'customer')
      .addSelect(['customer.id', 'customer.name'])
      .leftJoin('request.provider', 'provider')
      .addSelect(['provider.id'])
      .leftJoin('provider.user', 'providerUser')
      .addSelect(['providerUser.id', 'providerUser.name'])
      .leftJoin('request.partner', 'partner')
      .addSelect(['partner.id', 'partner.businessName'])
      .orderBy('request.createdAt', 'DESC');
  }

  private async paginate(
    qb: SelectQueryBuilder<ServiceRequest>,
    query: QueryRequestsDto,
    viewer: RequestViewer,
  ): Promise<Paginated<ReturnType<typeof toRequestSummary>>> {
    const { page, limit, status, search, sort, order } = query;
    // Day 8: one search box over several columns. ILIKE = case-insensitive
    // LIKE in PostgreSQL; the % and _ the user types are escaped, so
    // "50%" is searched as text and not as a wildcard.
    // UI round: + the customer's and the provider's name, and the short
    // request number ("#1B9D6BCD"): the id is a UUID, so its TEXT form is
    // compared with LIKE 'prefix%' (CAST(... AS TEXT)).
    if (search) {
      const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      const idPrefix = ID_PREFIX.exec(search)?.[1]?.toLowerCase();
      qb.andWhere(
        new Brackets((where) => {
          where
            .where('serviceType.name ILIKE :pattern', { pattern })
            .orWhere('request.address ILIKE :pattern')
            .orWhere('vehicle.plateNumber ILIKE :pattern')
            .orWhere('spec.make ILIKE :pattern')
            .orWhere('spec.model ILIKE :pattern')
            .orWhere('customer.name ILIKE :pattern')
            .orWhere('providerUser.name ILIKE :pattern');
          if (idPrefix) {
            where.orWhere('CAST(request.id AS TEXT) LIKE :idPrefix', {
              idPrefix: `${idPrefix}%`,
            });
          }
        }),
      );
    }

    // UI round: rows per status for the chips, with every filter EXCEPT
    // the status itself (so the other chips keep their numbers)
    const counts = await countBy(qb, 'request.status', ALL_STATUSES);
    if (status) qb.andWhere('request.status = :status', { status });

    // UI round: the column the user clicked, then newest first, then the
    // id: equal prices (or names) would otherwise come back in a random
    // order, and a row could appear on two pages.
    const { expression, direction, isDefault } = sortSpec(
      REQUEST_SORT_SQL,
      sort,
      order,
      'request.createdAt',
    );
    qb.orderBy(expression, direction, 'NULLS LAST');
    if (!isDefault) qb.addOrderBy('request.createdAt', 'DESC');
    qb.addOrderBy('request.id', 'ASC');

    // offset/limit instead of skip/take: listQuery() only joins MANY-TO-ONE
    // relations (one service, one vehicle, one customer...), so one SQL row
    // is one request and LIMIT is exact. skip/take would wrap the query in
    // a "SELECT DISTINCT id" sub-query (made for one-to-many joins) that
    // cannot ORDER BY an expression such as COALESCE(...).
    const [rows, total] = await qb
      .offset((page - 1) * limit)
      .limit(limit)
      .getManyAndCount();
    return {
      data: rows.map((row) => toRequestSummary(row, viewer)),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      counts,
    };
  }
}
