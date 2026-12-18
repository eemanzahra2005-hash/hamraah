// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4: WHO may see a request, and WHAT each of them sees.
// The responses are built field by field (never "...request"), so a column
// added to an entity later cannot leak into an API response by accident.
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import { RequestStatus, Role } from '../common/enums';
import { RequestOffer } from './entities/request-offer.entity';
import { RequestStatusHistory } from './entities/request-status-history.entity';
import {
  ReceiptCheck,
  ServiceRequest,
} from './entities/service-request.entity';
import { JOB_STATUSES } from './request-state-machine';
import { MAX_OTP_ATTEMPTS } from './request-utils';

export type RequestViewer = 'CUSTOMER' | 'PROVIDER' | 'PARTNER' | 'ADMIN';

// The ids that link the logged-in user to a request
export interface ViewerIds {
  providerId?: string | null; // my provider profile (PROVIDER)
  partnerId?: string | null; // my business (PARTNER)
}

// GET /api/requests/:id is allowed for: the customer who owns it, the
// provider assigned to it, that provider's partner (pump / workshop), or an
// admin. Anyone else gets null -> 403.
export function viewerOf(
  request: Pick<ServiceRequest, 'customerId' | 'providerId' | 'partnerId'>,
  user: Pick<AuthUser, 'id' | 'role'>,
  mine: ViewerIds = {},
): RequestViewer | null {
  switch (user.role) {
    case Role.ADMIN:
      return 'ADMIN';
    case Role.CUSTOMER:
      return request.customerId === user.id ? 'CUSTOMER' : null;
    case Role.PROVIDER:
      return mine.providerId && request.providerId === mine.providerId
        ? 'PROVIDER'
        : null;
    case Role.PARTNER:
      return mine.partnerId && request.partnerId === mine.partnerId
        ? 'PARTNER'
        : null;
    default:
      return null;
  }
}

// What the dispatcher is doing, shown to the customer while SEARCHING
export interface DispatchInfo {
  round: number;
  offersThisRound: number;
  maxOffersPerRound: number;
  waitingFor: {
    providerName: string;
    expiresAt: Date;
    secondsLeft: number;
  } | null;
  noProviderAvailable: boolean;
  message: string;
}

// The two hidden columns (select: false), loaded only for the customer
export interface RequestSecrets {
  otpCode: string | null;
  shareToken: string | null;
}

// Day 5: the fuel receipt check. The raw OCR text is for the admin only
// (it can contain other customers' details printed on the same slip).
export function toReceiptCheckView(
  check: ReceiptCheck | null,
  viewer: RequestViewer,
) {
  if (!check) return null;
  const { ocrText, ...rest } = check;
  return viewer === 'ADMIN' ? { ...rest, ocrText } : rest;
}

// Day 9: where the provider is, with the direction of travel and the time
export interface ProviderPosition {
  lat: number;
  lng: number;
  heading: number | null; // 0-360, 0 = north
  at: Date | null; // when it was sent (null = not known)
}

// Day 9: the position saved ON the request during this job, else the
// provider profile's position (e.g. right after accepting, before the
// first update). null = no position at all.
export function providerPositionOf(
  request: ServiceRequest,
): ProviderPosition | null {
  if (
    typeof request.providerLat === 'number' &&
    typeof request.providerLng === 'number'
  ) {
    return {
      lat: request.providerLat,
      lng: request.providerLng,
      heading: request.providerHeading ?? null,
      at: request.providerLocationAt ?? null,
    };
  }
  const profile = request.provider;
  if (
    typeof profile?.currentLat === 'number' &&
    typeof profile.currentLng === 'number'
  ) {
    return {
      lat: profile.currentLat,
      lng: profile.currentLng,
      heading: null,
      at: null,
    };
  }
  return null;
}

// The full request. Rules:
// - otpCode and shareToken: ONLY the customer (never providers or partners)
// - the customer's phone: the assigned provider (to call) and the admin
// - the provider's live location: while the job is running
export function toRequestView(
  request: ServiceRequest,
  viewer: RequestViewer,
  extras: { secrets?: RequestSecrets; dispatch?: DispatchInfo } = {},
) {
  const isCustomer = viewer === 'CUSTOMER';
  const jobIsLive = JOB_STATUSES.includes(request.status);
  const { provider, partner, customer, vehicle } = request;
  const otpLocked = request.otpAttempts >= MAX_OTP_ATTEMPTS;
  const shareToken = isCustomer ? extras.secrets?.shareToken : undefined;

  return {
    id: request.id,
    status: request.status,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    service: { code: request.serviceType.code, name: request.serviceType.name },
    vehicle: {
      id: vehicle.id,
      type: vehicle.spec.type,
      make: vehicle.spec.make,
      model: vehicle.spec.model,
      fuelType: vehicle.spec.fuelType,
      plateNumber: vehicle.plateNumber,
      colour: vehicle.colour,
    },
    details: request.details,
    address: request.address,
    city: request.city,
    lat: request.lat,
    lng: request.lng,
    priceEstimate: request.priceEstimate,
    finalPrice: request.finalPrice,
    priceBreakdown: request.priceBreakdown,
    distanceKm: request.distanceKm,
    etaMinutes: request.etaMinutes,
    // The customer does not need their own details back
    customer: isCustomer
      ? undefined
      : {
          id: customer.id,
          name: customer.name,
          phone:
            viewer === 'PROVIDER' || viewer === 'ADMIN'
              ? customer.phone
              : undefined,
        },
    provider: provider
      ? {
          id: provider.id,
          name: provider.user.name,
          phone: provider.user.phone,
          vehicleType: provider.vehicleType,
          ratingAvg: provider.ratingAvg,
          ratingCount: provider.ratingCount,
          location:
            jobIsLive && viewer !== 'PROVIDER'
              ? providerPositionOf(request)
              : null,
        }
      : null,
    partner: partner
      ? {
          id: partner.id,
          businessName: partner.businessName,
          type: partner.type,
          phone: partner.phone,
          address: partner.address,
        }
      : null,
    otp: isCustomer
      ? {
          code: extras.secrets?.otpCode ?? null,
          verified: request.otpVerifiedAt !== null,
          locked: otpLocked,
          tip: 'Tell this code to the provider only when they have arrived',
        }
      : {
          verified: request.otpVerifiedAt !== null,
          attemptsLeft: Math.max(0, MAX_OTP_ATTEMPTS - request.otpAttempts),
          locked: otpLocked,
        },
    shareToken,
    trackUrl: shareToken ? `/api/track/${shareToken}` : undefined,
    dispatch: extras.dispatch,
    cancellation:
      request.status === RequestStatus.CANCELLED
        ? {
            reason: request.cancellationReason,
            fee: request.cancellationFee,
            at: request.cancelledAt,
          }
        : null,
    completedAt: request.completedAt,
    receiptCheck: toReceiptCheckView(request.receiptCheck, viewer),
  };
}

// One row of a list (my requests, my riders' jobs, admin list)
export function toRequestSummary(
  request: ServiceRequest,
  viewer: RequestViewer,
) {
  return {
    id: request.id,
    status: request.status,
    createdAt: request.createdAt,
    service: { code: request.serviceType.code, name: request.serviceType.name },
    vehicle: {
      make: request.vehicle.spec.make,
      model: request.vehicle.spec.model,
      plateNumber: request.vehicle.plateNumber,
    },
    address: request.address,
    city: request.city,
    priceEstimate: request.priceEstimate,
    finalPrice: request.finalPrice,
    customer:
      viewer === 'CUSTOMER'
        ? undefined
        : { id: request.customer.id, name: request.customer.name },
    provider: request.provider
      ? { id: request.provider.id, name: request.provider.user.name }
      : null,
    partner: request.partner
      ? { id: request.partner.id, businessName: request.partner.businessName }
      : null,
    completedAt: request.completedAt,
    cancelledAt: request.cancelledAt,
    cancellationFee: request.cancellationFee,
    receiptStatus: request.receiptCheck?.status ?? null, // Day 5
  };
}

// GET /api/requests/:id/history: the timeline
export function toHistoryView(rows: RequestStatusHistory[]) {
  return rows.map((row) => ({
    status: row.status,
    note: row.note,
    at: row.createdAt,
    changedBy: row.changedBy
      ? {
          id: row.changedBy.id,
          name: row.changedBy.name,
          role: row.changedBy.role,
        }
      : null, // null = done by the system (dispatcher)
  }));
}

// Admin only: who the request was offered to and what they answered
export function toOfferAdminView(offers: RequestOffer[]) {
  return offers.map((offer) => ({
    id: offer.id,
    round: offer.round,
    status: offer.status,
    provider: { id: offer.provider.id, name: offer.provider.user.name },
    distanceKm: offer.distanceKm,
    etaMinutes: offer.etaMinutes,
    offeredAt: offer.createdAt,
    expiresAt: offer.expiresAt,
    respondedAt: offer.respondedAt,
    rejectReason: offer.rejectReason,
  }));
}
