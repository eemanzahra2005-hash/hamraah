// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  In,
  MoreThan,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import {
  OfferStatus,
  RequestStatus,
  ServiceCode,
  SettingKey,
} from '../common/enums';
import { periodRange } from '../common/period';
import { LiveUpdatesService } from '../notifications/live-updates.service';
import { splitEarning } from '../payments/commission';
import type { Payment } from '../payments/entities/payment.entity';
import { fuelCostOf } from '../payments/payment-rules';
import { PaymentsService } from '../payments/payments.service';
import { PRICING_STRATEGY } from '../pricing/pricing.constants';
import type { PricingStrategy } from '../pricing/pricing-strategy.interface';
import { ProvidersService } from '../providers/providers.service';
import { SettingsService } from '../settings/settings.service';
import { DispatchService } from './dispatch.service';
import { UpdateRequestStatusDto } from './dto/request-actions.dto';
import { RequestOffer } from './entities/request-offer.entity';
import { ServiceRequest } from './entities/service-request.entity';
import { acceptanceRate, countOffers } from './provider-stats';
import { addHistory, changeStatus } from './request-history';
import { JOB_STATUSES, nextProviderStatus } from './request-state-machine';
import { firstName, MAX_OTP_ATTEMPTS, otpMatches } from './request-utils';
import { RequestsService } from './requests.service';

// The PROVIDER side of a request: see offers, accept or reject, move the
// job forward step by step, check the customer's OTP.
// The routes are @RequireApproved() (ApprovedGuard); this service also
// requires the provider to be ONLINE.
@Injectable()
export class ProviderJobsService {
  constructor(
    @InjectRepository(RequestOffer)
    private readonly offersRepo: Repository<RequestOffer>,
    private readonly dataSource: DataSource,
    private readonly providersService: ProvidersService,
    private readonly dispatch: DispatchService,
    private readonly requestsService: RequestsService, // the views
    // Day 5: fuel paid before leaving the pump, refunds at completion,
    // live updates after every step
    private readonly paymentsService: PaymentsService,
    private readonly liveUpdates: LiveUpdatesService,
    @Inject(PRICING_STRATEGY) private readonly pricing: PricingStrategy,
    // Day 10: the commission percent, for "what will I earn?" on an offer
    private readonly settingsService: SettingsService,
  ) {}

  // ---------- GET /api/requests/offers/mine ----------

  // Open offers for me (normally 0 or 1), with what I need to decide.
  // No customer phone yet (only after accepting) and never the OTP.
  async findMyOffers(userId: string) {
    const provider = await this.onlineProvider(userId);
    const offers = await this.offersRepo.find({
      where: {
        providerId: provider.id,
        status: OfferStatus.OFFERED,
        expiresAt: MoreThan(new Date()),
      },
      relations: {
        request: { serviceType: true, vehicle: { spec: true }, customer: true },
      },
      order: { expiresAt: 'ASC' },
    });
    // Day 10: read once, used for every offer below
    const percent =
      offers.length > 0
        ? await this.settingsService.getNumber(
            SettingKey.PLATFORM_COMMISSION_PERCENT,
          )
        : 0;

    const now = Date.now();
    return offers.map(({ request, ...offer }) => ({
      offerId: offer.id,
      requestId: offer.requestId,
      expiresAt: offer.expiresAt,
      secondsLeft: Math.max(
        0,
        Math.ceil((offer.expiresAt.getTime() - now) / 1000),
      ),
      distanceKm: offer.distanceKm,
      etaMinutes: offer.etaMinutes,
      service: {
        code: request.serviceType.code,
        name: request.serviceType.name,
      },
      details: request.details,
      address: request.address,
      city: request.city,
      lat: request.lat,
      lng: request.lng,
      vehicle: {
        type: request.vehicle.spec.type,
        make: request.vehicle.spec.make,
        model: request.vehicle.spec.model,
        colour: request.vehicle.colour,
        plateNumber: request.vehicle.plateNumber,
      },
      customerFirstName: firstName(request.customer.name),
      priceEstimate: request.priceEstimate,
      priceBreakdown: request.priceBreakdown,
      // Day 10: what the provider keeps if the job is done at this price.
      // The SAME splitEarning() that creates the Earning row after payment,
      // so the offer card and the earnings page can never disagree.
      earning:
        request.priceEstimate === null
          ? null
          : splitEarning(
              request.priceEstimate,
              fuelCostOf(request.priceBreakdown),
              percent,
            ),
    }));
  }

  // ---------- Day 10: GET /api/providers/me/stats ----------

  // The provider dashboard's numbers that no other route has: the
  // acceptance rate (last 30 days), jobs completed today and the job that
  // is running now (for the "current job" card). Works online and offline.
  async stats(userId: string) {
    const provider = await this.providersService.getMine(userId);
    const since = periodRange('month').from; // the last 30 days
    const today = periodRange('today').from; // midnight, Pakistan time

    const [offerRows, completedToday, activeJob] = await Promise.all([
      // One row per offer status: SELECT status, COUNT(*) ... GROUP BY status
      this.offersRepo
        .createQueryBuilder('offer')
        .select('offer.status', 'status')
        .addSelect('COUNT(*)', 'count')
        .where('offer.providerId = :providerId', { providerId: provider.id })
        .andWhere('offer.createdAt >= :since', { since })
        .groupBy('offer.status')
        .getRawMany<{ status: OfferStatus; count: string }>(),
      this.dataSource.getRepository(ServiceRequest).count({
        where: {
          providerId: provider.id,
          status: RequestStatus.COMPLETED,
          completedAt: MoreThanOrEqual(today),
        },
      }),
      this.dataSource.getRepository(ServiceRequest).findOne({
        where: { providerId: provider.id, status: In([...JOB_STATUSES]) },
        relations: { serviceType: true },
      }),
    ]);
    const offers = countOffers(offerRows);

    return {
      isOnline: provider.isOnline,
      ratingAvg: provider.ratingAvg,
      ratingCount: provider.ratingCount,
      today: { from: today, completedJobs: completedToday },
      offers: { since, ...offers, acceptanceRate: acceptanceRate(offers) },
      activeJob: activeJob
        ? {
            id: activeJob.id,
            status: activeJob.status,
            service: {
              code: activeJob.serviceType.code,
              name: activeJob.serviceType.name,
            },
            address: activeJob.address,
            etaMinutes: activeJob.etaMinutes,
          }
        : null,
    };
  }

  // ---------- POST /api/requests/:id/accept (race-safe) ----------

  // Two providers (or a double click) can call this at the same moment.
  // Inside ONE transaction the request row is locked with SELECT ... FOR
  // UPDATE: the second caller WAITS until the first commits, then reads
  // status ACCEPTED and gets 409. Exactly one accept can win.
  async accept(user: AuthUser, id: string) {
    const provider = await this.onlineProvider(user.id);

    const offerId = await this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(ServiceRequest, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!request) throw new NotFoundException('Request not found');
      if (request.status !== RequestStatus.SEARCHING) {
        throw new ConflictException(
          `This request is already ${request.status}, it cannot be accepted`,
        );
      }

      const offer = await manager.findOne(RequestOffer, {
        where: {
          requestId: id,
          providerId: provider.id,
          status: OfferStatus.OFFERED,
        },
      });
      if (!offer) {
        throw new ConflictException(
          'This request is not offered to you (or you already answered)',
        );
      }
      if (offer.expiresAt.getTime() <= Date.now()) {
        throw new ConflictException(
          'Your offer expired (45 seconds), so the request goes to another provider',
        );
      }
      // One job at a time
      const busy = await manager.exists(ServiceRequest, {
        where: { providerId: provider.id, status: In([...JOB_STATUSES]) },
      });
      if (busy) {
        throw new ConflictException(
          'Finish your current job before accepting another one',
        );
      }

      offer.status = OfferStatus.ACCEPTED;
      offer.respondedAt = new Date();
      await manager.save(offer);

      request.providerId = provider.id;
      // FUEL: the rider's pump; mechanic: their workshop (null if independent)
      request.partnerId = provider.partner?.id ?? null;
      request.distanceKm = offer.distanceKm;
      request.etaMinutes = offer.etaMinutes;
      await changeStatus(
        manager,
        request,
        RequestStatus.ACCEPTED,
        user.id,
        `Accepted by ${user.name} (ETA ${offer.etaMinutes} min)`,
      );
      return offer.id;
    });

    this.dispatch.cancelExpiry(offerId); // the 45 s timer is no longer needed
    await this.liveUpdates.requestStatusChanged(id);
    return this.requestsService.findOneFor(user, id);
  }

  // ---------- POST /api/requests/:id/reject ----------

  async reject(user: AuthUser, id: string, reason?: string) {
    const provider = await this.onlineProvider(user.id);

    const offerId = await this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(ServiceRequest, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!request) throw new NotFoundException('Request not found');

      const offer = await manager.findOne(RequestOffer, {
        where: {
          requestId: id,
          providerId: provider.id,
          status: OfferStatus.OFFERED,
        },
      });
      if (!offer) {
        throw new ConflictException(
          'This request is not offered to you (or you already answered)',
        );
      }
      offer.status = OfferStatus.REJECTED;
      offer.respondedAt = new Date();
      offer.rejectReason = reason ?? null;
      await manager.save(offer);
      return offer.id;
    });

    this.dispatch.cancelExpiry(offerId);
    await this.dispatch.offerNext(id); // straight to the next provider
    return {
      requestId: id,
      message: 'Offer rejected. The request goes to the next provider.',
    };
  }

  // ---------- PATCH /api/requests/:id/status ----------

  // Only the NEXT step is allowed: ACCEPTED -> ON_THE_WAY -> ARRIVED ->
  // IN_PROGRESS (after the OTP) -> COMPLETED (sets the final price)
  async updateStatus(user: AuthUser, id: string, dto: UpdateRequestStatusDto) {
    const provider = await this.onlineProvider(user.id);

    const { note, changedPayment } = await this.dataSource.transaction(
      async (manager) => {
        const request = await manager.findOne(ServiceRequest, {
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!request) throw new NotFoundException('Request not found');
        if (request.providerId !== provider.id) {
          throw new ForbiddenException('This job is not assigned to you');
        }

        const next = nextProviderStatus(request.status);
        if (!next) {
          throw new ConflictException(
            request.status === RequestStatus.CANCELLED
              ? 'The customer cancelled this job'
              : `This job is ${request.status}: there is no next step`,
          );
        }
        if (dto.status !== next) {
          throw new ConflictException(
            `This job is ${request.status}, so the next status must be ${next} (not ${dto.status})`,
          );
        }
        if (next === RequestStatus.IN_PROGRESS && !request.otpVerifiedAt) {
          throw new ConflictException(
            `Verify the customer's OTP first: POST /api/requests/${id}/verify-otp`,
          );
        }

        // The service type is needed for COMPLETED (fuel price) and the checks
        const { serviceType, details } = (await manager.findOne(
          ServiceRequest,
          {
            where: { id },
            relations: { serviceType: true },
          },
        )) as ServiceRequest;
        const isFuel = serviceType.code === ServiceCode.FUEL;
        if (
          dto.litresDelivered !== undefined &&
          (next !== RequestStatus.COMPLETED || !isFuel)
        ) {
          throw new BadRequestException(
            'litresDelivered is only sent when completing a FUEL job',
          );
        }
        // Day 5: the fuel is bought at the pump BEFORE the rider sets off, so
        // the customer must have paid for it (or chosen cash on delivery)
        if (
          isFuel &&
          next === RequestStatus.ON_THE_WAY &&
          !(await this.paymentsService.isFuelPrepayReady(manager, id))
        ) {
          throw new ConflictException(
            `The customer has not paid for the fuel yet. Leave the pump once they pay (POST /api/payments/requests/${id}/pay) or choose cash on delivery.`,
          );
        }

        let note: string | null = null;
        let changedPayment: Payment | null = null;
        if (next === RequestStatus.COMPLETED) {
          request.completedAt = new Date();
          request.finalPrice = request.priceEstimate;
          const litres = dto.litresDelivered;
          if (
            isFuel &&
            litres !== undefined &&
            request.priceBreakdown &&
            request.priceEstimate !== null
          ) {
            if (litres > (details.litres ?? 0)) {
              throw new BadRequestException(
                `litresDelivered cannot be more than the ${details.litres} L ordered`,
              );
            }
            // Same price per litre as quoted, for the litres really delivered
            const final = this.pricing.withDeliveredLitres(
              {
                breakdown: request.priceBreakdown,
                total: request.priceEstimate,
              },
              litres,
            );
            request.priceBreakdown = final.breakdown;
            request.finalPrice = final.total;
            request.details = { ...details, litresDelivered: litres };
          }
          note =
            `Job completed. Final price PKR ${request.finalPrice}` +
            (litres !== undefined ? ` (${litres} L delivered)` : '') +
            '.';
          // Day 5: fewer litres than prepaid -> lower the cash or refund the
          // difference to the wallet, in this same transaction
          if (isFuel) {
            const settled = await this.paymentsService.settleFuelAtCompletion(
              manager,
              request,
            );
            if (settled) {
              note += ` ${settled.note}`;
              changedPayment = settled.payment;
            }
          }
        }

        await changeStatus(manager, request, next, user.id, note);
        return { note, changedPayment };
      },
    );

    // After the commit: the customer's screen and notifications
    if (changedPayment) {
      await this.paymentsService.announce(id, [changedPayment]);
    }
    await this.liveUpdates.requestStatusChanged(id, note);
    return this.requestsService.findOneFor(user, id);
  }

  // ---------- POST /api/requests/:id/verify-otp ----------

  // At ARRIVED the customer reads out their 4-digit code. The right code
  // proves the right provider came; IN_PROGRESS is only allowed after it.
  // 5 wrong tries lock the OTP (423 Locked).
  async verifyOtp(user: AuthUser, id: string, otp: string) {
    const provider = await this.onlineProvider(user.id);

    const outcome = await this.dataSource.transaction(async (manager) => {
      // otpCode is select: false, so it is asked for by name
      const request = await manager.findOne(ServiceRequest, {
        where: { id },
        select: {
          id: true,
          status: true,
          providerId: true,
          otpCode: true,
          otpAttempts: true,
          otpVerifiedAt: true,
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!request) throw new NotFoundException('Request not found');
      if (request.providerId !== provider.id) {
        throw new ForbiddenException('This job is not assigned to you');
      }
      if (request.otpVerifiedAt) {
        return {
          verified: true,
          attemptsLeft: MAX_OTP_ATTEMPTS - request.otpAttempts,
        };
      }
      if (request.status !== RequestStatus.ARRIVED) {
        throw new ConflictException(
          `Verify the OTP after you have ARRIVED (this job is ${request.status})`,
        );
      }
      if (request.otpAttempts >= MAX_OTP_ATTEMPTS) {
        throw new HttpException(
          'The OTP is locked after 5 wrong tries. The customer can cancel without a fee or contact Hamraah support.',
          HttpStatus.LOCKED,
        );
      }

      if (otpMatches(request.otpCode, otp)) {
        await manager.update(ServiceRequest, id, { otpVerifiedAt: new Date() });
        await addHistory(
          manager,
          id,
          RequestStatus.ARRIVED,
          user.id,
          'OTP verified: the customer confirmed the provider',
        );
        return {
          verified: true,
          attemptsLeft: MAX_OTP_ATTEMPTS - request.otpAttempts,
        };
      }

      // Wrong: count it. This SAVES (commit), and the error is thrown after
      // the transaction; throwing inside would roll the counter back.
      const attempts = request.otpAttempts + 1;
      await manager.update(ServiceRequest, id, { otpAttempts: attempts });
      if (attempts >= MAX_OTP_ATTEMPTS) {
        await addHistory(
          manager,
          id,
          RequestStatus.ARRIVED,
          user.id,
          'OTP locked after 5 wrong tries',
        );
      }
      return { verified: false, attemptsLeft: MAX_OTP_ATTEMPTS - attempts };
    });

    if (!outcome.verified) {
      if (outcome.attemptsLeft === 0) {
        throw new HttpException(
          'Wrong OTP. That was the 5th wrong try, so the OTP is now locked.',
          HttpStatus.LOCKED,
        );
      }
      throw new BadRequestException(
        `Wrong OTP. ${outcome.attemptsLeft} ${outcome.attemptsLeft === 1 ? 'try' : 'tries'} left.`,
      );
    }
    return {
      requestId: id,
      verified: true,
      message: `OTP verified. Start the work with PATCH /api/requests/${id}/status { "status": "IN_PROGRESS" }`,
    };
  }

  // ---------- Helpers ----------

  // My profile (with my partner); job routes need me ONLINE
  private async onlineProvider(userId: string) {
    const provider = await this.providersService.getMine(userId);
    if (!provider.isOnline) {
      throw new BadRequestException(
        'You are offline. Go online (PATCH /api/providers/me/availability) to work on jobs.',
      );
    }
    return provider;
  }
}
