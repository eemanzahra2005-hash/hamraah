// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4 unit tests for the request state machine (pure functions).
import { ConflictException } from '@nestjs/common';
import { RequestStatus } from '../common/enums';
import {
  ACTIVE_STATUSES,
  ALLOWED_TRANSITIONS,
  assertTransition,
  CANCELLABLE_STATUSES,
  canTransition,
  cancellationFeeApplies,
  isActive,
  JOB_STATUSES,
  nextProviderStatus,
  PROVIDER_STEPS,
} from './request-state-machine';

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

describe('Request state machine', () => {
  it('allows the whole happy path, one step at a time', () => {
    const path = [
      REQUESTED,
      SEARCHING,
      ACCEPTED,
      ON_THE_WAY,
      ARRIVED,
      IN_PROGRESS,
      COMPLETED,
    ];
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransition(path[i], path[i + 1])).toBe(true);
    }
  });

  it('refuses skipping steps or going back', () => {
    expect(canTransition(SEARCHING, COMPLETED)).toBe(false);
    expect(canTransition(ACCEPTED, ARRIVED)).toBe(false); // skips ON_THE_WAY
    expect(canTransition(ARRIVED, COMPLETED)).toBe(false); // skips IN_PROGRESS
    expect(canTransition(ON_THE_WAY, ACCEPTED)).toBe(false); // backwards
  });

  it('has no way out of COMPLETED and CANCELLED', () => {
    expect(ALLOWED_TRANSITIONS[COMPLETED]).toEqual([]);
    expect(ALLOWED_TRANSITIONS[CANCELLED]).toEqual([]);
    expect(canTransition(CANCELLED, SEARCHING)).toBe(false);
  });

  it('lets the customer cancel until the work starts, not after', () => {
    expect(CANCELLABLE_STATUSES).toEqual([
      REQUESTED,
      SEARCHING,
      ACCEPTED,
      ON_THE_WAY,
      ARRIVED,
    ]);
    expect(canTransition(IN_PROGRESS, CANCELLED)).toBe(false);
    expect(canTransition(COMPLETED, CANCELLED)).toBe(false);
  });

  it('charges the cancellation fee only once a provider has accepted', () => {
    expect(cancellationFeeApplies(SEARCHING)).toBe(false);
    expect(cancellationFeeApplies(ACCEPTED)).toBe(true);
    expect(cancellationFeeApplies(ON_THE_WAY)).toBe(true);
    expect(cancellationFeeApplies(ARRIVED)).toBe(true);
  });

  it('assertTransition throws 409 and lists the allowed next statuses', () => {
    expect(() => assertTransition(ACCEPTED, COMPLETED)).toThrow(
      ConflictException,
    );
    expect(() => assertTransition(ACCEPTED, COMPLETED)).toThrow(
      'A ACCEPTED request cannot become COMPLETED. Allowed next: ON_THE_WAY or CANCELLED.',
    );
    expect(() => assertTransition(COMPLETED, CANCELLED)).toThrow(
      'It is finished.',
    );
    expect(() => assertTransition(SEARCHING, ACCEPTED)).not.toThrow();
  });

  it('gives the provider exactly one next step', () => {
    expect(nextProviderStatus(ACCEPTED)).toBe(ON_THE_WAY);
    expect(nextProviderStatus(ON_THE_WAY)).toBe(ARRIVED);
    expect(nextProviderStatus(ARRIVED)).toBe(IN_PROGRESS);
    expect(nextProviderStatus(IN_PROGRESS)).toBe(COMPLETED);
    // nothing to do before accepting, or after the end
    expect(nextProviderStatus(SEARCHING)).toBeNull();
    expect(nextProviderStatus(COMPLETED)).toBeNull();
    expect(nextProviderStatus(CANCELLED)).toBeNull();
  });

  it('every provider step is an allowed transition of the table', () => {
    let current: RequestStatus = ACCEPTED;
    for (const step of PROVIDER_STEPS) {
      expect(canTransition(current, step)).toBe(true);
      current = step;
    }
  });

  it('knows which statuses are active and which keep a provider busy', () => {
    expect(ACTIVE_STATUSES).not.toContain(COMPLETED);
    expect(ACTIVE_STATUSES).not.toContain(CANCELLED);
    expect(isActive(SEARCHING)).toBe(true);
    expect(JOB_STATUSES).toEqual([ACCEPTED, ON_THE_WAY, ARRIVED, IN_PROGRESS]);
  });
});
