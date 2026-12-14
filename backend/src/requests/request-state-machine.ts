// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4: the life cycle of a service request as a STATE MACHINE.
// Every status change goes through assertTransition(), so a request can
// never jump from SEARCHING to COMPLETED or come back from CANCELLED.
//
//   REQUESTED -> SEARCHING -> ACCEPTED -> ON_THE_WAY -> ARRIVED -> IN_PROGRESS -> COMPLETED
//       |            |           |            |            |
//       +------------+-----------+------------+------------+--> CANCELLED (by the customer)
//
// Plain functions and constants (no database), so they are easy to unit test.
import { ConflictException } from '@nestjs/common';
import { RequestStatus } from '../common/enums';

const {
  REQUESTED,
  SEARCHING,
  ACCEPTED,
  ON_THE_WAY,
  ARRIVED,
  IN_PROGRESS,
  COMPLETED,
  CANCELLED,
} = RequestStatus;

// Every allowed move. Anything not in this table is refused.
export const ALLOWED_TRANSITIONS: Readonly<
  Record<RequestStatus, readonly RequestStatus[]>
> = {
  [REQUESTED]: [SEARCHING, CANCELLED],
  [SEARCHING]: [ACCEPTED, CANCELLED],
  [ACCEPTED]: [ON_THE_WAY, CANCELLED],
  [ON_THE_WAY]: [ARRIVED, CANCELLED],
  [ARRIVED]: [IN_PROGRESS, CANCELLED],
  [IN_PROGRESS]: [COMPLETED], // the work has started: no cancelling
  [COMPLETED]: [], // final
  [CANCELLED]: [], // final
};

// The provider's own steps after accepting, in order (PATCH .../status)
export const PROVIDER_STEPS = [
  ON_THE_WAY,
  ARRIVED,
  IN_PROGRESS,
  COMPLETED,
] as const;
export type ProviderStep = (typeof PROVIDER_STEPS)[number];

// Finished requests
export const FINAL_STATUSES: readonly RequestStatus[] = [COMPLETED, CANCELLED];

// Open requests: a customer can only have one of these at a time
export const ACTIVE_STATUSES: readonly RequestStatus[] = Object.values(
  RequestStatus,
).filter((status) => !FINAL_STATUSES.includes(status));

// A provider in one of these is busy with a job and gets no new offers
export const JOB_STATUSES: readonly RequestStatus[] = [
  ACCEPTED,
  ON_THE_WAY,
  ARRIVED,
  IN_PROGRESS,
];

// Statuses from which the customer may cancel (= until the work starts)
export const CANCELLABLE_STATUSES: readonly RequestStatus[] = Object.values(
  RequestStatus,
).filter((status) => ALLOWED_TRANSITIONS[status].includes(CANCELLED));

// Cancelling here costs the CANCELLATION_FEE: a provider already accepted
// and has started to travel for this customer.
export const FEE_STATUSES: readonly RequestStatus[] = [
  ACCEPTED,
  ON_THE_WAY,
  ARRIVED,
];

export function canTransition(from: RequestStatus, to: RequestStatus) {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

// 409 Conflict: the body is valid, but the request is not in a state that
// allows this change (e.g. ACCEPTED -> COMPLETED skips three steps).
export function assertTransition(from: RequestStatus, to: RequestStatus) {
  if (canTransition(from, to)) return;
  const allowed = ALLOWED_TRANSITIONS[from];
  throw new ConflictException(
    `A ${from} request cannot become ${to}. ` +
      (allowed.length > 0
        ? `Allowed next: ${allowed.join(' or ')}.`
        : 'It is finished.'),
  );
}

// The provider's next step, e.g. ACCEPTED -> ON_THE_WAY; null if the
// provider has nothing to do (not accepted yet, finished or cancelled)
export function nextProviderStatus(
  current: RequestStatus,
): ProviderStep | null {
  if (current === ACCEPTED) return ON_THE_WAY;
  const index = PROVIDER_STEPS.indexOf(current as ProviderStep);
  if (index === -1 || index === PROVIDER_STEPS.length - 1) return null;
  return PROVIDER_STEPS[index + 1];
}

export const isActive = (status: RequestStatus) =>
  ACTIVE_STATUSES.includes(status);

export const isCancellable = (status: RequestStatus) =>
  CANCELLABLE_STATUSES.includes(status);

export const cancellationFeeApplies = (status: RequestStatus) =>
  FEE_STATUSES.includes(status);
