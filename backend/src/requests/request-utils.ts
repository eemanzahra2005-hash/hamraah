// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Small helpers for service requests: OTP, share token, price input.
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { PriceInput } from '../pricing/pricing-strategy.interface';
import { ServiceType } from '../service-types/entities/service-type.entity';
import {
  RequestDetails,
  ServiceRequest,
} from './entities/service-request.entity';

// 5 wrong OTP tries lock it (a 4-digit code has only 10,000 values, so
// unlimited tries would let someone guess it)
export const MAX_OTP_ATTEMPTS = 5;

// The public tracking link works until 2 hours after the job ends
export const SHARE_LINK_HOURS = 2;

// When the share link stops working; null = the job has not ended yet.
// Day 9: one function for the REST page (TrackingService) and the guest
// socket (RealtimeGateway), so both apply the same rule.
export function shareLinkExpiresAt(
  request: Pick<ServiceRequest, 'completedAt' | 'cancelledAt'>,
): Date | null {
  const closedAt = request.completedAt ?? request.cancelledAt;
  return closedAt
    ? new Date(closedAt.getTime() + SHARE_LINK_HOURS * 60 * 60 * 1000)
    : null;
}

// "0427": node:crypto's randomInt is cryptographically secure, unlike
// Math.random(), so the next code cannot be predicted from earlier ones.
export function generateOtp(): string {
  return randomInt(0, 10_000).toString().padStart(4, '0');
}

// 24 random bytes -> 32 URL-safe characters, e.g. "kT3x...". Impossible to
// guess, so only people who were sent the link can follow the provider.
export function generateShareToken(): string {
  return randomBytes(24).toString('base64url');
}

// Compares in constant time, so the answer time does not reveal how many
// digits were right (a "timing attack").
export function otpMatches(expected: string | null, given: string): boolean {
  if (!expected || expected.length !== given.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(given));
}

// "Usman Ghani" -> "Usman" (the public tracking page shows only this)
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0];
}

// What the pricing strategy needs, from a service type + the request details
export function buildPriceInput(
  serviceType: ServiceType,
  details: RequestDetails,
  distanceKm: number,
  at: Date = new Date(),
): PriceInput {
  return {
    service: {
      code: serviceType.code,
      name: serviceType.name,
      baseFee: serviceType.baseFee,
      perKmRate: serviceType.perKmRate,
    },
    distanceKm,
    towDistanceKm: details.towDistanceKm,
    litres: details.litres,
    fuelType: details.fuelType,
    at,
  };
}
