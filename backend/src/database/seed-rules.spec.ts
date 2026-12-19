// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { RequestStatus as S } from '../common/enums';
import { demoId, momentToDate, otpCheckedAt, stepsUpTo } from './seed-rules';

// The full happy path the seed writes (ARRIVED twice: arrival, then OTP ok)
const path = [
  S.REQUESTED,
  S.SEARCHING,
  S.ACCEPTED,
  S.ON_THE_WAY,
  S.ARRIVED,
  S.ARRIVED,
  S.IN_PROGRESS,
  S.COMPLETED,
].map((status, minute) => ({ status, minute }));
const statuses = (steps: { status: S }[]) => steps.map((step) => step.status);

describe('stepsUpTo (Day 14 demo timelines)', () => {
  it('COMPLETED keeps the whole history', () => {
    expect(stepsUpTo(path, S.COMPLETED)).toHaveLength(8);
  });

  it('a running job stops at its current status', () => {
    expect(statuses(stepsUpTo(path, S.SEARCHING))).toEqual([
      S.REQUESTED,
      S.SEARCHING,
    ]);
    expect(stepsUpTo(path, S.ACCEPTED)).toHaveLength(3);
    expect(stepsUpTo(path, S.ON_THE_WAY)).toHaveLength(4);
    expect(stepsUpTo(path, S.IN_PROGRESS)).toHaveLength(7);
  });

  it('ARRIVED stops BEFORE the OTP step (the customer has not told it yet)', () => {
    const steps = stepsUpTo(path, S.ARRIVED);
    expect(steps).toHaveLength(5);
    expect(steps.at(-1)).toEqual({ status: S.ARRIVED, minute: 4 });
  });

  it('CANCELLED stops at the status it was cancelled in', () => {
    expect(statuses(stepsUpTo(path, S.CANCELLED, S.SEARCHING))).toEqual([
      S.REQUESTED,
      S.SEARCHING,
    ]);
    expect(stepsUpTo(path, S.CANCELLED, S.ON_THE_WAY)).toHaveLength(4);
  });

  it('refuses a cancelled job without "cancelledAfter", or a missing step', () => {
    expect(() => stepsUpTo(path, S.CANCELLED)).toThrow('cancelledAfter');
    expect(() => stepsUpTo(path.slice(0, 2), S.ACCEPTED)).toThrow(
      'no ACCEPTED step',
    );
  });

  it('the OTP is checked only once the work has started', () => {
    expect(otpCheckedAt(S.ARRIVED)).toBe(false);
    expect(otpCheckedAt(S.IN_PROGRESS)).toBe(true);
    expect(otpCheckedAt(S.COMPLETED)).toBe(true);
  });
});

describe('demoId (UUID v5, Day 14)', () => {
  it('the same name always gives the same id; another name another id', () => {
    expect(demoId('sos-open')).toBe(demoId('sos-open'));
    expect(demoId('sos-open')).not.toBe(demoId('sos-resolved'));
  });

  it('is a valid version-5 UUID (version digit 5, variant 8/9/a/b)', () => {
    expect(demoId('scan-1')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe('momentToDate', () => {
  const now = new Date('2026-12-20T10:00:00Z'); // 15:00 in Pakistan

  it('minutesAgo counts back from now', () => {
    expect(momentToDate({ minutesAgo: 30 }, now).toISOString()).toBe(
      '2026-12-20T09:30:00.000Z',
    );
  });

  it('daysAgo + time is a Pakistan clock time (UTC+5)', () => {
    expect(momentToDate({ daysAgo: 2, time: '14:20' }, now).toISOString()).toBe(
      '2026-12-18T09:20:00.000Z',
    );
  });

  it('uses the Pakistan date, not the UTC date, late in the evening', () => {
    const lateUtc = new Date('2026-12-20T20:00:00Z'); // already 21 Dec in PKT
    expect(
      momentToDate({ daysAgo: 0, time: '08:00' }, lateUtc).toISOString(),
    ).toBe('2026-12-21T03:00:00.000Z');
  });

  it('needs minutesAgo, or daysAgo with a time', () => {
    expect(() => momentToDate({ daysAgo: 1 }, now)).toThrow('minutesAgo');
  });
});
