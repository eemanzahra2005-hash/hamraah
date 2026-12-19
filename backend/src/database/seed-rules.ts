// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 14: small pure helpers of the demo seed (no database, unit-tested).
import { createHash } from 'node:crypto';
import { RequestStatus } from '../common/enums';

// ---------- 1. How far a demo job has got ----------

// The seed writes a job's history as the full happy path
//   REQUESTED, SEARCHING, ACCEPTED, ON_THE_WAY, ARRIVED, ARRIVED (OTP ok),
//   IN_PROGRESS, COMPLETED
// and then keeps only the steps up to the job's CURRENT status:
//   ARRIVED      -> up to the FIRST ARRIVED (the OTP is not checked yet)
//   IN_PROGRESS  -> up to IN_PROGRESS (the OTP step is included)
//   CANCELLED    -> up to the status it was cancelled in (the caller adds
//                   the CANCELLED step itself, with the reason and the fee)
//   COMPLETED    -> everything
// One rule covers all of them: cut after the FIRST step with that status.
export function stepsUpTo<T extends { status: RequestStatus }>(
  steps: T[],
  status: RequestStatus,
  cancelledAfter?: RequestStatus,
): T[] {
  const target = status === RequestStatus.CANCELLED ? cancelledAfter : status;
  if (!target || target === RequestStatus.CANCELLED) {
    throw new Error('A cancelled demo job needs "cancelledAfter"');
  }
  const index = steps.findIndex((step) => step.status === target);
  if (index < 0) {
    throw new Error(`The timeline has no ${target} step`);
  }
  return steps.slice(0, index + 1);
}

// Has the provider already checked the customer's OTP at this status?
// (Needed for otpVerifiedAt: the work can only start after the OTP.)
export function otpCheckedAt(status: RequestStatus): boolean {
  return (
    status === RequestStatus.IN_PROGRESS || status === RequestStatus.COMPLETED
  );
}

// ---------- 2. Stable ids for demo rows ----------

// Fixed "namespace" for the demo data (any constant UUID works; this one
// was generated once and must never change, or every demo id changes).
const DEMO_NAMESPACE = '6f1d3c52-8a0e-4c47-9b7e-2f4a9d1c0b38';

// UUID version 5 = a NAME-BASED id: SHA-1 of (namespace + name), so the
// same name always gives the same id. The demo seed uses it for rows that
// have no natural unique key (an SOS alert, a notification, a scan):
// "is demoId('sos-open') already in the table?" makes running the seed a
// second time a no-op instead of a duplicate. (RFC 9562, section 5.5)
export function demoId(name: string): string {
  const namespace = Buffer.from(DEMO_NAMESPACE.replace(/-/g, ''), 'hex');
  const hash = createHash('sha1')
    .update(namespace)
    .update(name, 'utf8')
    .digest();
  hash[6] = (hash[6] & 0x0f) | 0x50; // version 5
  hash[8] = (hash[8] & 0x3f) | 0x80; // RFC variant (10xx)
  const hex = hash.subarray(0, 16).toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

// ---------- 3. When did it happen? ----------

// "daysAgo + time" (Pakistan time, e.g. 3 days ago at 14:20) is used for
// finished jobs; "minutesAgo" for jobs that are still running, so a seeded
// job "on the way" really started a few minutes ago.
export interface DemoMoment {
  daysAgo?: number;
  time?: string; // "14:20", Pakistan time (UTC+5, no daylight saving)
  minutesAgo?: number;
}

export function momentToDate(moment: DemoMoment, now = new Date()): Date {
  if (moment.minutesAgo !== undefined) {
    return new Date(now.getTime() - moment.minutesAgo * 60_000);
  }
  if (moment.daysAgo === undefined || !moment.time) {
    throw new Error('A demo date needs "minutesAgo", or "daysAgo" + "time"');
  }
  const day = new Date(now.getTime() - moment.daysAgo * 24 * 60 * 60 * 1000);
  const pktDate = new Date(day.getTime() + 5 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10); // "2026-12-12"
  return new Date(`${pktDate}T${moment.time}:00+05:00`);
}
