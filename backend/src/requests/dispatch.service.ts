// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Interval, SchedulerRegistry } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, LessThan, MoreThan, Repository } from 'typeorm';
import { OfferStatus, RequestStatus, ServiceCode } from '../common/enums';
import { GeoPoint, GeoService } from '../geo/geo.service';
import { LiveUpdatesService } from '../notifications/live-updates.service';
import { PRICING_STRATEGY } from '../pricing/pricing.constants';
import type { PricingStrategy } from '../pricing/pricing-strategy.interface';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ProvidersService } from '../providers/providers.service';
import { ROUTING_SERVICE } from '../routing/routing.constants';
import type {
  RouteEstimate,
  RoutingService,
} from '../routing/routing-service.interface';
import { RequestOffer } from './entities/request-offer.entity';
import { ServiceRequest } from './entities/service-request.entity';
import { addHistory } from './request-history';
import { JOB_STATUSES } from './request-state-machine';
import { buildPriceInput } from './request-utils';
import { DispatchInfo } from './request-view';

// ---------- Dispatch rules ----------
export const SEARCH_RADIUS_KM = 15; // GeoService (straight line) filter
export const ROUTED_CANDIDATES = 10; // the nearest 10 get a road route
export const QUOTE_LIMIT = 5; // the quote shows the best 5
export const OFFER_TIMEOUT_SECONDS = 45; // time a provider has to answer
export const MAX_OFFERS_PER_ROUND = 3; // then "no provider available"
const SWEEP_EVERY_MS = 15_000;
const SWEEP_GRACE_MS = 5_000; // the timer should have handled it by then

// A provider who could take the job, with the road route to the customer
export interface Candidate {
  provider: ProviderProfile; // with user (name), services and partner (pump)
  straightLineKm: number;
  route: RouteEstimate;
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const pointOf = (p: ProviderProfile): GeoPoint => ({
  // never null: availableProvidersQuery() skips providers without a location
  lat: p.currentLat as number,
  lng: p.currentLng as number,
});

// Best first: the customer's preferred provider, then the shortest ETA, then
// the best rating (two riders 4 minutes away: the 4.8 one before the 4.5 one)
export function rankCandidates<
  T extends {
    provider: { id: string; ratingAvg: number };
    route: { durationMinutes: number; distanceKm: number };
  },
>(candidates: T[], preferredProviderId?: string | null): T[] {
  return [...candidates].sort((a, b) => {
    if (preferredProviderId) {
      if (a.provider.id === preferredProviderId) return -1;
      if (b.provider.id === preferredProviderId) return 1;
    }
    return (
      a.route.durationMinutes - b.route.durationMinutes ||
      b.provider.ratingAvg - a.provider.ratingAvg ||
      a.route.distanceKm - b.route.distanceKm
    );
  });
}

// Day 4: offers a SEARCHING request to one provider at a time.
//
//   offerNext() -> OFFERED (45 s timer) -> accepted?  -> ACCEPTED (done)
//                                       -> rejected / no answer -> offerNext()
//   after 3 offers in a round, or nobody left -> "no provider available":
//   the request stays SEARCHING and the customer can retry or cancel.
//
// Timers: SchedulerRegistry (@nestjs/schedule) keeps one named timeout per
// offer, so it can be cancelled when the provider answers. Timers live in
// memory and are lost on a restart, so a sweep (@Interval) every 15 s also
// expires overdue offers and restarts stalled searches from the database.
@Injectable()
export class DispatchService {
  private readonly logger = new Logger(DispatchService.name);
  private sweeping = false;

  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    @InjectRepository(RequestOffer)
    private readonly offersRepo: Repository<RequestOffer>,
    private readonly dataSource: DataSource,
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly providersService: ProvidersService,
    private readonly geoService: GeoService,
    // Day 5: "new offer" to the provider, "no provider" to the customer
    private readonly liveUpdates: LiveUpdatesService,
    // Interfaces injected through their tokens (custom providers)
    @Inject(ROUTING_SERVICE) private readonly routing: RoutingService,
    @Inject(PRICING_STRATEGY) private readonly pricing: PricingStrategy,
  ) {}

  // ---------- Who can do the job? (quote + dispatch) ----------

  // Approved, online providers of this service within 15 km who are NOT busy
  // (no running job and no open offer), with road distance + ETA.
  // keepProviderId: the customer's preferred provider is always routed,
  // even if 10 others are closer in a straight line.
  async findCandidates(
    service: ServiceCode,
    origin: GeoPoint,
    options: { keepProviderId?: string | null } = {},
  ): Promise<Candidate[]> {
    const providers = await this.providersService
      .availableProvidersQuery(service)
      // the pump's address and position (FUEL quote shows where fuel comes from)
      .addSelect([
        'partner.area',
        'partner.address',
        'partner.lat',
        'partner.lng',
      ])
      // NOT EXISTS sub-queries: "has no job in progress" ...
      .andWhere((qb) => {
        const busy = qb
          .subQuery()
          .select('1')
          .from(ServiceRequest, 'job')
          .where('job.providerId = provider.id')
          .andWhere('job.status IN (:...jobStatuses)')
          .getQuery();
        return `NOT EXISTS ${busy}`;
      })
      // ... "and is not deciding about another offer right now"
      .andWhere((qb) => {
        const deciding = qb
          .subQuery()
          .select('1')
          .from(RequestOffer, 'pending')
          .where('pending.providerId = provider.id')
          .andWhere('pending.status = :offered')
          .andWhere('pending.expiresAt > :now')
          .getQuery();
        return `NOT EXISTS ${deciding}`;
      })
      .setParameters({
        jobStatuses: [...JOB_STATUSES],
        offered: OfferStatus.OFFERED,
        now: new Date(),
      })
      .getMany();

    // Straight-line distance first (cheap, no internet): drop those over
    // 15 km, keep the nearest 10, then ask ROUTING_SERVICE for real roads
    // in ONE call for all of them.
    const shortlist = this.geoService
      .sortByDistance(origin, providers, pointOf, SEARCH_RADIUS_KM)
      .filter(
        (entry, index) =>
          index < ROUTED_CANDIDATES || entry.item.id === options.keepProviderId,
      );
    const routes = await this.routing.routesTo(
      shortlist.map((entry) => pointOf(entry.item)),
      origin,
    );

    return shortlist.map((entry, i) => ({
      provider: entry.item,
      straightLineKm: round2(entry.distanceKm),
      route: routes[i],
    }));
  }

  // ---------- Offering ----------

  // Offers the request to the best provider not asked yet in this round.
  // Safe to call at any time and more than once: it does nothing if the
  // request is no longer SEARCHING or someone is still deciding.
  // precomputed: candidates the caller just found (saves a routing call).
  async offerNext(requestId: string, precomputed?: Candidate[]): Promise<void> {
    const request = await this.requestsRepo.findOne({
      where: { id: requestId },
      relations: { serviceType: true },
    });
    if (
      !request ||
      request.status !== RequestStatus.SEARCHING ||
      request.noProviderAvailable
    ) {
      return;
    }

    const offers = await this.offersRepo.findBy({ requestId });
    const now = new Date();
    if (
      offers.some((o) => o.status === OfferStatus.OFFERED && o.expiresAt > now)
    ) {
      return; // a provider is still deciding
    }
    const thisRound = offers.filter((o) => o.round === request.dispatchRound);
    if (thisRound.length >= MAX_OFFERS_PER_ROUND) {
      await this.markNoProvider(
        requestId,
        `${MAX_OFFERS_PER_ROUND} providers did not accept. Search again (POST /api/requests/${requestId}/retry) or cancel.`,
      );
      return;
    }

    // Skip whoever was asked in this round, and anyone who said NO to this
    // request (a provider whose offer only expired may be asked on a retry)
    const skip = new Set([
      ...thisRound.map((o) => o.providerId),
      ...offers
        .filter((o) => o.status === OfferStatus.REJECTED)
        .map((o) => o.providerId),
    ]);
    const candidates = (
      precomputed ??
      (await this.findCandidates(
        request.serviceType.code,
        { lat: request.lat, lng: request.lng },
        { keepProviderId: request.preferredProviderId },
      ))
    ).filter((candidate) => !skip.has(candidate.provider.id));
    const [best] = rankCandidates(candidates, request.preferredProviderId);
    if (!best) {
      await this.markNoProvider(
        requestId,
        `No ${offers.length > 0 ? 'other ' : ''}provider is available nearby right now. ` +
          `Search again (POST /api/requests/${requestId}/retry) or cancel.`,
      );
      return;
    }

    // The price is fixed the first time the request is offered (normally
    // when it is booked). Worked out before the transaction, so the row is
    // not locked while the settings are read.
    const price =
      request.priceEstimate === null
        ? await this.pricing.calculate(
            buildPriceInput(
              request.serviceType,
              request.details,
              best.route.distanceKm,
            ),
          )
        : null;

    const offer = await this.dataSource.transaction(async (manager) => {
      // Lock the request row (SELECT ... FOR UPDATE): an accept, a cancel or
      // another offerNext() for this request waits until we commit
      const locked = await manager.findOne(ServiceRequest, {
        where: { id: requestId },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !locked ||
        locked.status !== RequestStatus.SEARCHING ||
        locked.noProviderAvailable
      ) {
        return null;
      }
      // Check again under the lock: another call may have offered meanwhile
      const stillOpen = await manager.exists(RequestOffer, {
        where: {
          requestId,
          status: OfferStatus.OFFERED,
          expiresAt: MoreThan(new Date()),
        },
      });
      const offeredThisRound = await manager.count(RequestOffer, {
        where: { requestId, round: locked.dispatchRound },
      });
      if (stillOpen || offeredThisRound >= MAX_OFFERS_PER_ROUND) {
        return null;
      }

      if (price && locked.priceEstimate === null) {
        locked.priceBreakdown = price.breakdown;
        locked.priceEstimate = price.total;
        await manager.save(locked);
      }
      return manager.save(
        manager.create(RequestOffer, {
          requestId,
          providerId: best.provider.id,
          status: OfferStatus.OFFERED,
          round: locked.dispatchRound,
          expiresAt: new Date(Date.now() + OFFER_TIMEOUT_SECONDS * 1000),
          distanceKm: best.route.distanceKm,
          etaMinutes: best.route.durationMinutes,
        }),
      );
    });

    if (offer) {
      this.scheduleExpiry(offer);
      this.logger.log(
        `Request ${requestId} offered to ${best.provider.user.name} ` +
          `(round ${offer.round}, ETA ${offer.etaMinutes} min, ${OFFER_TIMEOUT_SECONDS} s to answer)`,
      );
      // Day 5: pushed live to the provider's app (offer:new)
      await this.liveUpdates.offerCreated(offer.id);
    }
  }

  // The search gives up for now; the request STAYS SEARCHING
  private async markNoProvider(requestId: string, message: string) {
    const marked = await this.dataSource.transaction(async (manager) => {
      const locked = await manager.findOne(ServiceRequest, {
        where: { id: requestId },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !locked ||
        locked.status !== RequestStatus.SEARCHING ||
        locked.noProviderAvailable
      ) {
        return false;
      }
      const stillOpen = await manager.exists(RequestOffer, {
        where: {
          requestId,
          status: OfferStatus.OFFERED,
          expiresAt: MoreThan(new Date()),
        },
      });
      if (stillOpen) return false;

      locked.noProviderAvailable = true;
      await manager.save(locked);
      await addHistory(
        manager,
        requestId,
        RequestStatus.SEARCHING,
        null,
        message,
      );
      return true;
    });
    if (!marked) return;
    this.logger.log(`Request ${requestId}: no provider available`);
    // Day 5: the customer is told at once (retry or cancel)
    await this.liveUpdates.requestStatusChanged(requestId, message);
  }

  // ---------- Timers ----------

  private timerName(offerId: string) {
    return `offer-${offerId}`;
  }

  // One named timeout per offer: "after 45 s, if still OFFERED, expire it"
  private scheduleExpiry(offer: RequestOffer) {
    const delay = Math.max(0, offer.expiresAt.getTime() - Date.now());
    const timer = setTimeout(() => {
      this.expireOffer(offer.id).catch((error: Error) =>
        this.logger.error(
          `Could not expire offer ${offer.id}: ${error.message}`,
        ),
      );
    }, delay);
    this.schedulerRegistry.addTimeout(this.timerName(offer.id), timer);
  }

  // Called when the provider answered (or the customer cancelled)
  cancelExpiry(offerId: string) {
    const name = this.timerName(offerId);
    if (this.schedulerRegistry.doesExist('timeout', name)) {
      this.schedulerRegistry.deleteTimeout(name); // clearTimeout + forget it
    }
  }

  // No answer in 45 seconds: EXPIRED, and the next provider is asked
  async expireOffer(offerId: string): Promise<void> {
    this.cancelExpiry(offerId);
    const offer = await this.offersRepo.findOneBy({ id: offerId });
    if (!offer || offer.status !== OfferStatus.OFFERED) return;

    // "WHERE status = OFFERED": if the provider accepted at this very moment,
    // this updates 0 rows and the accept wins
    const result = await this.offersRepo.update(
      { id: offerId, status: OfferStatus.OFFERED },
      { status: OfferStatus.EXPIRED, respondedAt: new Date() },
    );
    if (!result.affected) return;
    this.logger.log(
      `Offer ${offerId} expired (no answer in ${OFFER_TIMEOUT_SECONDS} s)`,
    );
    await this.offerNext(offer.requestId);
  }

  // Safety net, every 15 seconds: offers whose timer was lost (server
  // restart) are expired, and SEARCHING requests that nobody is working on
  // get their next offer.
  @Interval('dispatch-sweep', SWEEP_EVERY_MS)
  async sweep(): Promise<void> {
    if (this.sweeping) return; // the previous sweep is still running
    this.sweeping = true;
    try {
      const overdue = await this.offersRepo.find({
        where: {
          status: OfferStatus.OFFERED,
          expiresAt: LessThan(new Date(Date.now() - SWEEP_GRACE_MS)),
        },
        take: 50,
      });
      for (const offer of overdue) {
        await this.expireOffer(offer.id);
      }

      const stalled = await this.requestsRepo
        .createQueryBuilder('request')
        .select('request.id')
        .where('request.status = :searching', {
          searching: RequestStatus.SEARCHING,
        })
        .andWhere('request.noProviderAvailable = false')
        .andWhere('request.updatedAt < :before', {
          before: new Date(Date.now() - 2 * SWEEP_GRACE_MS),
        })
        .andWhere((qb) => {
          const open = qb
            .subQuery()
            .select('1')
            .from(RequestOffer, 'offer')
            .where('offer.requestId = request.id')
            .andWhere('offer.status = :offered')
            .getQuery();
          return `NOT EXISTS ${open}`;
        })
        .setParameter('offered', OfferStatus.OFFERED)
        .take(20)
        .getMany();
      for (const request of stalled) {
        await this.offerNext(request.id);
      }
    } catch (error) {
      this.logger.error(`Dispatch sweep failed: ${(error as Error).message}`);
    } finally {
      this.sweeping = false;
    }
  }

  // ---------- For the customer's view ----------

  // "Waiting for Usman Ghani to accept (32 s left)"
  async dispatchInfo(request: ServiceRequest): Promise<DispatchInfo> {
    const offers = await this.offersRepo.find({
      where: { requestId: request.id, round: request.dispatchRound },
      relations: { provider: { user: true } },
      order: { createdAt: 'ASC' },
    });
    const now = Date.now();
    const open = offers.find(
      (o) => o.status === OfferStatus.OFFERED && o.expiresAt.getTime() > now,
    );
    const waitingFor = open
      ? {
          providerName: open.provider.user.name,
          expiresAt: open.expiresAt,
          secondsLeft: Math.ceil((open.expiresAt.getTime() - now) / 1000),
        }
      : null;

    let message = 'Looking for the next provider...';
    if (request.noProviderAvailable) {
      message = `No provider available. Search again (POST /api/requests/${request.id}/retry) or cancel.`;
    } else if (waitingFor) {
      message = `Waiting for ${waitingFor.providerName} to accept (${waitingFor.secondsLeft} s left)`;
    }

    return {
      round: request.dispatchRound,
      offersThisRound: offers.length,
      maxOffersPerRound: MAX_OFFERS_PER_ROUND,
      waitingFor,
      noProviderAvailable: request.noProviderAvailable,
      message,
    };
  }
}
