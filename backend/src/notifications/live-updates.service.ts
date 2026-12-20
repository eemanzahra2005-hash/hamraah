// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { formatPkr } from '../common/money';
import {
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  RequestStatus,
  ServiceCode,
  SosStatus,
} from '../common/enums';
import { RequestOffer } from '../requests/entities/request-offer.entity';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { JOB_STATUSES } from '../requests/request-state-machine';
import { NotificationsService } from './notifications.service';
import { RealtimeGateway } from './realtime.gateway';
import {
  ADMINS_ROOM,
  requestRoom,
  trackRoom,
  userRoom,
  WS_EVENTS,
} from './realtime.constants';

// Day 9: one live position of the provider ("provider:location").
// Built by LiveTrackingService (requests module) after the position is
// saved. The Day 5 fields (requestId, providerId, lat, lng, at) keep their
// names; the rest is new.
export interface TrackingEvent {
  requestId: string;
  providerId: string;
  lat: number;
  lng: number;
  heading: number | null; // 0-360, 0 = north (rotates the map arrow)
  at: Date;
  distanceKm: number; // road distance still to drive
  etaMinutes: number; // 0 once arrived
  nearby: boolean; // closer than 300 m (straight line)
  pathIndex: number | null; // the route segment it is on; null = off route
  source: 'osrm' | 'haversine' | null; // how distance and ETA were worked out
  simulated: boolean; // true = sent by the demo simulation
  demo?: { step: number; steps: number }; // simulation progress
}

// Day 6: what admins see about one SOS (live event and GET /admin/sos)
export interface SosEvent {
  id: string;
  status: SosStatus;
  lat: number;
  lng: number;
  mapsUrl: string;
  message: string | null;
  requestId: string | null;
  customer: { id: string; name: string; phone: string };
  createdAt: Date;
  resolvedAt: Date | null;
  resolvedBy: { id: string; name: string } | null;
  resolutionNote: string | null;
}

// The fields of a payment that the live event and the messages need
export interface PaymentEvent {
  id: string;
  type: PaymentType;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  refundedAmount?: number;
  failureReason?: string | null;
}

const PAYMENT_FOR: Record<PaymentType, string> = {
  [PaymentType.FUEL_PREPAY]: 'the fuel',
  [PaymentType.SERVICE]: 'the service',
};

// Day 5: "something happened, tell everyone who cares".
// Other services call these methods AFTER their transaction committed.
// Each method:
//   1. emits a Socket.io event to the right rooms (live screens), and
//   2. saves a Notification (bell icon, and the polling fallback).
// None of them ever throws: the job step or payment already succeeded, so
// a problem here is only logged.
@Injectable()
export class LiveUpdatesService {
  private readonly logger = new Logger(LiveUpdatesService.name);

  constructor(
    private readonly gateway: RealtimeGateway,
    private readonly notifications: NotificationsService,
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    @InjectRepository(RequestOffer)
    private readonly offersRepo: Repository<RequestOffer>,
  ) {}

  // ---------- Request status ----------

  // ACCEPTED, ON_THE_WAY, ARRIVED, IN_PROGRESS, COMPLETED, CANCELLED, and the
  // "no provider available" moment of SEARCHING
  async requestStatusChanged(requestId: string, note?: string | null) {
    try {
      const request = await this.requestsRepo.findOne({
        where: { id: requestId },
        relations: {
          serviceType: true,
          provider: { user: true },
          partner: { owner: true },
        },
      });
      if (!request) return;
      const providerUserId = request.provider?.user.id;
      // UI round "professional tables": the owner of the pump / workshop
      // whose rider or mechanic does the job, so the partner's Jobs table
      // updates live too (before, partners only polled every 30 s)
      const partnerOwnerId = request.partner?.owner?.id;
      const at = new Date();

      this.gateway.emit(
        [
          requestRoom(request.id),
          userRoom(request.customerId),
          ...(providerUserId ? [userRoom(providerUserId)] : []),
          ...(partnerOwnerId ? [userRoom(partnerOwnerId)] : []),
          // Day 11: every admin online, so the admin dashboard's live map
          // and counters update on a new booking or a status change
          ADMINS_ROOM,
        ],
        WS_EVENTS.REQUEST_STATUS,
        {
          requestId: request.id,
          status: request.status,
          note: note ?? null,
          noProviderAvailable: request.noProviderAvailable,
          etaMinutes: request.etaMinutes,
          finalPrice: request.finalPrice,
          at,
        },
      );
      // Day 9: the share-trip page gets the same event name, but only the
      // status (no note, no price)
      this.gateway.emit([trackRoom(request.id)], WS_EVENTS.REQUEST_STATUS, {
        status: request.status,
        at,
      });

      const message = this.customerMessage(request, note ?? null);
      if (message) {
        await this.notifications.notify([request.customerId], {
          type: NotificationType.REQUEST_STATUS,
          ...message,
          data: { requestId: request.id, status: request.status },
        });
      }
      // The provider must stop driving to a customer who cancelled
      if (request.status === RequestStatus.CANCELLED && providerUserId) {
        await this.notifications.notify([providerUserId], {
          type: NotificationType.REQUEST_STATUS,
          title: 'The customer cancelled the job',
          body: note ?? 'The request was cancelled.',
          data: { requestId: request.id, status: request.status },
        });
      }
    } catch (error) {
      this.logError('request status', error);
    }
  }

  // What the customer reads; null = nothing worth a notification
  private customerMessage(
    request: ServiceRequest,
    note: string | null,
  ): { title: string; body: string } | null {
    const name = request.provider?.user.name ?? 'Your provider';
    const isFuel = request.serviceType.code === ServiceCode.FUEL;
    switch (request.status) {
      case RequestStatus.SEARCHING:
        return request.noProviderAvailable
          ? { title: 'No provider available', body: note ?? '' }
          : null; // the customer just booked: no need for a message
      case RequestStatus.ACCEPTED:
        return {
          title: `${name} accepted your request`,
          body:
            `ETA ${request.etaMinutes ?? '?'} min.` +
            (isFuel
              ? ' Pay for the fuel now (wallet, card, JazzCash, Easypaisa or cash on delivery) so the rider can leave the pump.'
              : ''),
        };
      case RequestStatus.ON_THE_WAY:
        return { title: `${name} is on the way`, body: 'Follow them live.' };
      case RequestStatus.ARRIVED:
        return {
          title: `${name} has arrived`,
          body: 'Tell them your 4-digit OTP code to start the work.',
        };
      case RequestStatus.IN_PROGRESS:
        return { title: 'Work has started', body: `${name} is working on it.` };
      case RequestStatus.COMPLETED:
        return {
          title: 'Job completed',
          body: `${note ?? ''} Please pay and rate ${name}.`.trim(),
        };
      case RequestStatus.CANCELLED:
        return { title: 'Request cancelled', body: note ?? '' };
      default:
        return null;
    }
  }

  // ---------- New offer (to one provider) ----------

  async offerCreated(offerId: string) {
    try {
      const offer = await this.offersRepo.findOne({
        where: { id: offerId },
        relations: { provider: { user: true }, request: { serviceType: true } },
      });
      if (!offer) return;
      const service = offer.request.serviceType.name;
      const providerUserId = offer.provider.user.id;

      this.gateway.emit([userRoom(providerUserId)], WS_EVENTS.OFFER_NEW, {
        offerId: offer.id,
        requestId: offer.requestId,
        service: { code: offer.request.serviceType.code, name: service },
        distanceKm: offer.distanceKm,
        etaMinutes: offer.etaMinutes,
        priceEstimate: offer.request.priceEstimate,
        expiresAt: offer.expiresAt,
      });
      await this.notifications.notify([providerUserId], {
        type: NotificationType.NEW_OFFER,
        title: `New ${service} job`,
        body: `${offer.distanceKm} km away (${offer.etaMinutes} min). Accept within 45 seconds.`,
        data: { requestId: offer.requestId, offerId: offer.id },
      });
    } catch (error) {
      this.logError('new offer', error);
    }
  }

  // ---------- Payments ----------

  async paymentChanged(requestId: string, payment: PaymentEvent) {
    try {
      const request = await this.requestsRepo.findOne({
        where: { id: requestId },
        relations: { provider: { user: true } },
      });
      if (!request) return;
      const providerUserId = request.provider?.user.id;

      this.gateway.emit(
        [
          requestRoom(requestId),
          userRoom(request.customerId),
          ...(providerUserId ? [userRoom(providerUserId)] : []),
        ],
        WS_EVENTS.PAYMENT_UPDATED,
        { requestId, ...payment, at: new Date() },
      );

      const what = PAYMENT_FOR[payment.type];
      const amount = formatPkr(payment.amount);
      const data = { requestId, paymentId: payment.id };
      const type = NotificationType.PAYMENT;

      if (payment.status === PaymentStatus.PAID) {
        await this.notifications.notify([request.customerId], {
          type,
          title: 'Payment received',
          body: `${amount} for ${what} (${payment.method}). Thank you!`,
          data,
        });
        if (providerUserId) {
          await this.notifications.notify([providerUserId], {
            type,
            title:
              payment.type === PaymentType.FUEL_PREPAY
                ? 'Fuel is paid: you can leave the pump'
                : 'The customer has paid',
            body: `${amount} for ${what} (${payment.method}).`,
            data,
          });
        }
      } else if (
        payment.status === PaymentStatus.PENDING &&
        payment.method === PaymentMethod.CASH &&
        providerUserId
      ) {
        await this.notifications.notify([providerUserId], {
          type,
          title: 'Cash to collect',
          body: `Collect ${amount} in cash for ${what}, then confirm with POST /api/payments/requests/${requestId}/cash-received.`,
          data,
        });
      } else if (payment.status === PaymentStatus.FAILED) {
        await this.notifications.notify([request.customerId], {
          type,
          title: 'Payment failed',
          body: `${amount} for ${what} could not be paid: ${payment.failureReason ?? 'declined'}.`,
          data,
        });
      } else if (payment.status === PaymentStatus.REFUNDED) {
        await this.notifications.notify([request.customerId], {
          type,
          title: 'Refund to your wallet',
          body: `${formatPkr(payment.refundedAmount ?? payment.amount)} for ${what} was refunded to your Hamraah wallet.`,
          data,
        });
      }
    } catch (error) {
      this.logError('payment', error);
    }
  }

  // ---------- Provider location (live map) ----------

  // PATCH /providers/me/location: if the provider has a running job, the
  // new position goes to that request's room (the customer's map).
  // Returns the request id it was sent to, or null.
  async providerMoved(
    providerId: string,
    lat: number,
    lng: number,
  ): Promise<string | null> {
    try {
      const job = await this.requestsRepo.findOne({
        where: { providerId, status: In([...JOB_STATUSES]) },
        select: { id: true },
      });
      if (!job) return null;
      const at = new Date();
      this.gateway.emit([requestRoom(job.id)], WS_EVENTS.PROVIDER_LOCATION, {
        requestId: job.id,
        providerId,
        lat,
        lng,
        at,
      });
      // Day 9: also to the share-trip page (position only, no ids)
      this.gateway.emit([trackRoom(job.id)], WS_EVENTS.PROVIDER_LOCATION, {
        lat,
        lng,
        at,
      });
      return job.id;
    } catch (error) {
      this.logError('provider location', error);
      return null;
    }
  }

  // Day 9: PATCH /requests/:id/location and the demo simulation.
  // The position is already saved on the request; this only broadcasts it:
  // - room request:<id> (customer, admin, partner): the full event
  // - room track:<id> (share-trip page): the same WITHOUT the request and
  //   provider ids, which a family member does not need
  // No notification is saved: a position every 2 seconds is not news.
  providerTracked(event: TrackingEvent): void {
    try {
      this.gateway.emit(
        [requestRoom(event.requestId)],
        WS_EVENTS.PROVIDER_LOCATION,
        event,
      );
      const { requestId, providerId: _providerId, ...forGuests } = event;
      this.gateway.emit(
        [trackRoom(requestId)],
        WS_EVENTS.PROVIDER_LOCATION,
        forGuests,
      );
    } catch (error) {
      this.logError('provider tracking', error);
    }
  }

  // ---------- Day 6: SOS ----------

  // A customer pressed SOS: a live "sos:new" to every admin online (the
  // "admins" room), a notification for every admin (also the ones offline),
  // and one for the partner whose rider/mechanic is on the customer's job.
  async sosRaised(sos: SosEvent, partnerUserId: string | null) {
    try {
      this.gateway.emit([ADMINS_ROOM], WS_EVENTS.SOS_NEW, sos);
      const message = {
        type: NotificationType.SOS,
        body: `${sos.message ?? 'Needs help now.'} Location: ${sos.mapsUrl}`,
        data: { sosId: sos.id, requestId: sos.requestId },
      };
      await this.notifications.notifyAdmins({
        ...message,
        title: `SOS from ${sos.customer.name}`,
      });
      if (partnerUserId) {
        await this.notifications.notify([partnerUserId], {
          ...message,
          title: `SOS on one of your jobs: ${sos.customer.name}`,
        });
      }
    } catch (error) {
      this.logError('SOS', error);
    }
  }

  // An admin closed the SOS: other admins' lists update live, and the
  // customer is told that someone dealt with it
  async sosResolved(sos: SosEvent) {
    try {
      this.gateway.emit([ADMINS_ROOM], WS_EVENTS.SOS_RESOLVED, sos);
      await this.notifications.notify([sos.customer.id], {
        type: NotificationType.SOS,
        title: 'Your SOS was handled',
        body:
          sos.resolutionNote ??
          'Hamraah support has dealt with your SOS. Call 1122 if you still need help.',
        data: { sosId: sos.id, requestId: sos.requestId },
      });
    } catch (error) {
      this.logError('SOS resolved', error);
    }
  }

  private logError(what: string, error: unknown) {
    this.logger.error(
      `Live update (${what}) failed: ${(error as Error).message}`,
    );
  }
}
