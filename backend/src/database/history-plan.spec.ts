// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// UI round "3D charts": the demo history must really fill the charts.
// These tests read the REAL data files, so a typo in history.json (a
// provider who does not do that service, too few waiting customers ...) is
// caught here and not on the morning of the viva.
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  RequestStatus,
  ServiceCode,
  TubeType,
  TyrePosition,
  VehicleType,
} from '../common/enums';
import { buildHistory, HistoryCustomer, HistoryPlan } from './history-plan';
import type { DemoUserRow, ServiceRequestRow } from './seed';

const DATA = path.join(__dirname, '..', '..', 'data');
const read = <T>(file: string): T =>
  JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf-8')) as T;

const plan = read<HistoryPlan>('history.json');
const catalogue = read<
  { type: VehicleType; make: string; model: string; fuelType: string }[]
>('vehicle-catalogue.json');
const providers =
  read<
    { email: string; services: ServiceCode[]; verificationStatus?: string }[]
  >('providers.json');
const showcase = read<{
  customers: DemoUserRow[];
  requests: ServiceRequestRow[];
}>('showcase.json');
const baseJobs = read<ServiceRequestRow[]>('service-requests.json');

const asCustomer = (user: DemoUserRow): HistoryCustomer => {
  const spec = catalogue.find(
    (row) =>
      row.make === user.vehicle!.make && row.model === user.vehicle!.model,
  )!;
  return {
    email: user.email,
    plateNumber: user.vehicle!.plateNumber,
    bike: spec.type === VehicleType.BIKE,
    fuelType: spec.fuelType as HistoryCustomer['fuelType'],
  };
};
const customers = [
  ...read<DemoUserRow[]>('demo-users.json'),
  ...showcase.customers,
]
  .filter((user) => user.vehicle)
  .map(asCustomer);
const waiting = plan.waitingCustomers.map(asCustomer);
const history = buildHistory(plan, customers, waiting);

// The day a demo job was booked: "minutesAgo" jobs are today's
const dayOf = (row: ServiceRequestRow) =>
  row.minutesAgo !== undefined ? 0 : row.daysAgo!;
const OPEN = (row: ServiceRequestRow) =>
  row.status !== RequestStatus.COMPLETED &&
  row.status !== RequestStatus.CANCELLED;

describe('demo history (history.json -> buildHistory)', () => {
  it('builds one job per planned job, each with its own key, every run the same', () => {
    const planned = plan.days.reduce(
      (sum, day) =>
        sum + (day.completed ?? 0) + (day.cancelled ?? 0) + (day.open ?? 0),
      0,
    );
    expect(history).toHaveLength(planned);
    expect(new Set(history.map((row) => row.key)).size).toBe(planned);
    expect(buildHistory(plan, customers, waiting)).toEqual(history); // no randomness
  });

  it('fills the 7-day chart: a different total every day, with completed, open and cancelled jobs', () => {
    const all = [...baseJobs, ...showcase.requests, ...history];
    const week = [0, 1, 2, 3, 4, 5, 6].map((day) => {
      const jobs = all.filter((row) => dayOf(row) === day);
      return {
        total: jobs.length,
        completed: jobs.filter((r) => r.status === RequestStatus.COMPLETED)
          .length,
        cancelled: jobs.filter((r) => r.status === RequestStatus.CANCELLED)
          .length,
        open: jobs.filter(OPEN).length,
      };
    });
    expect(new Set(week.map((day) => day.total)).size).toBe(7);
    expect(week.every((day) => day.completed > 0)).toBe(true);
    expect(
      week.filter((day) => day.cancelled > 0).length,
    ).toBeGreaterThanOrEqual(5);
    expect(week.filter((day) => day.open > 0).length).toBeGreaterThanOrEqual(3);
  });

  it('spreads the jobs over the last 30 days with every service (service mix, revenue)', () => {
    const days = new Set(history.map(dayOf));
    expect(Math.max(...days)).toBeLessThanOrEqual(29);
    expect(days.size).toBe(30);
    expect(new Set(history.map((row) => row.service))).toEqual(
      new Set(Object.values(ServiceCode)),
    );
    // today's jobs are given in minutes, so they are finished by now
    for (const row of history.filter((r) => dayOf(r) === 0)) {
      expect(row.minutesAgo).toBeGreaterThanOrEqual(60);
    }
  });

  it('only gives a job to an approved provider who offers that service (not the flagged one)', () => {
    for (const row of history.filter((r) => r.provider)) {
      const provider = providers.find((p) => p.email === row.provider);
      expect(provider?.services).toContain(row.service);
      expect(provider?.verificationStatus).not.toBe('PENDING');
    }
    // nasir is the demo's flagged provider: good reviews would unflag him
    expect(history.some((row) => row.provider === 'nasir@hamraah.pk')).toBe(
      false,
    );
  });

  it('keeps one active job per customer: open jobs go to the waiting customers', () => {
    const open = history.filter(OPEN);
    expect(open.length).toBeGreaterThan(0);
    for (const row of open) {
      expect(row.status).toBe(RequestStatus.SEARCHING);
      expect(row.provider).toBeUndefined();
    }
    const everyOpen = [...showcase.requests, ...history].filter(OPEN);
    const owners = everyOpen.map((row) => row.customer);
    expect(new Set(owners).size).toBe(owners.length);
  });

  it('fits the vehicle: no towing for a bike, bike tyres are front/rear with a tube', () => {
    const bikes = new Set(
      [...customers, ...waiting]
        .filter((c) => c.bike)
        .map((c) => c.plateNumber),
    );
    for (const row of history.filter((r) => bikes.has(r.plateNumber))) {
      expect(row.service).not.toBe(ServiceCode.TOWING);
      if (row.service === ServiceCode.TYRE) {
        expect([TyrePosition.FRONT, TyrePosition.REAR]).toContain(
          row.details.tyrePosition,
        );
        expect(row.details.tubeType).toBe(TubeType.TUBE);
      }
    }
  });

  it('pays every completed job (fuel jobs pay fuel too) and never by wallet', () => {
    for (const row of history.filter(
      (r) => r.status === RequestStatus.COMPLETED,
    )) {
      expect(row.payments?.service).toBeDefined();
      expect(row.payments?.service).not.toBe('WALLET');
      if (row.service === ServiceCode.FUEL) {
        expect(row.payments?.fuel).toBeDefined();
        expect(row.litresDelivered).toBe(row.details.litres);
      }
    }
  });

  it('refuses a plan with more open jobs than waiting customers', () => {
    const greedy = {
      ...plan,
      days: [{ daysAgo: 1, open: waiting.length + 1 }],
    };
    expect(() => buildHistory(greedy, customers, waiting)).toThrow(
      /one waiting customer per open job/,
    );
  });
});
