// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 11: one marker group on the admin's live map (GET /api/admin/requests/live).
// A pure function (no database), so the unit test can check it with a plain object.
import { RequestStatus } from '../common/enums';
import { ServiceRequest } from './entities/service-request.entity';
import { providerPositionOf } from './request-view';

// Minutes since a moment, never negative ("waiting 12 min" on the map)
export function minutesSince(date: Date, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / 60_000));
}

// What the admin needs to SEE a request on the map and open it:
// - the customer's point (where help is needed)
// - the provider's live point, if one is assigned and has sent a position
// No OTP, no share token and no payment data: the map does not need them.
export function toLiveMapItem(request: ServiceRequest, now: Date = new Date()) {
  const provider = request.provider;
  return {
    id: request.id,
    status: request.status,
    service: { code: request.serviceType.code, name: request.serviceType.name },
    lat: request.lat,
    lng: request.lng,
    address: request.address,
    createdAt: request.createdAt,
    waitingMinutes: minutesSince(request.createdAt, now),
    // SEARCHING after every offer was turned down: this one needs a look
    noProviderAvailable:
      request.status === RequestStatus.SEARCHING && request.noProviderAvailable,
    customer: { id: request.customer.id, name: request.customer.name },
    provider: provider
      ? {
          id: provider.id,
          name: provider.user.name,
          vehicleType: provider.vehicleType,
          location: providerPositionOf(request),
        }
      : null,
  };
}
