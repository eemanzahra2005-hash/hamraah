// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// UI round "3D charts": the PURE part of the demo history (seed-history.ts).
// No database, no clock, no Nest imports: data/history.json in, demo job rows
// out. That is why the unit test (history-plan.spec.ts) can check every job
// without starting the app.
import {
  BatteryService,
  FuelType,
  MechanicProblem,
  PaymentMethod,
  RequestStatus,
  ServiceCode,
  TubeType,
  TyrePosition,
  TyreProblem,
} from '../common/enums';
import type { RequestDetails } from '../requests/entities/service-request.entity';
import type { DemoUserRow, ServiceRequestRow } from './seed';
import type { DemoMoment } from './seed-rules';

// ---------- Shape of data/history.json ----------
interface Place {
  address: string;
  lat: number;
  lng: number;
}
export interface HistoryDay {
  daysAgo: number; // 0 = today
  completed?: number;
  cancelled?: number;
  open?: number; // still SEARCHING: nobody was free and the customer never cancelled
}
export interface HistoryPlan {
  waitingCustomers: DemoUserRow[]; // one per OPEN job (one active job per customer)
  days: HistoryDay[];
  services: ServiceCode[]; // FUEL appears most often, like in real life
  providers: Record<ServiceCode, string[]>;
  places: Place[];
  workshops: Place[]; // where a tow truck takes the car
  times: string[]; // "HH:MM", Pakistan time
  minutesAgoToday: number[]; // today's jobs: so long ago that they are finished
  reviews: { rating: number; comment: string }[];
  cancelReasons: string[];
}

// A customer who can book: their plate, and whether it is a bike (no towing,
// bike tyres) and what fuel it takes
export interface HistoryCustomer {
  email: string;
  plateNumber: string;
  bike: boolean;
  fuelType: FuelType;
}

export const HISTORY_TOKEN_PREFIX = 'history';

// The n-th item of a list, round and round (the "fixed rotation")
const pick = <T>(list: readonly T[], n: number): T => list[n % list.length];
const fits = (service: ServiceCode, customer: HistoryCustomer) =>
  !(customer.bike && service === ServiceCode.TOWING); // a bike is not towed

type Kind = 'completed' | 'cancelled' | 'open';

const MECHANIC_NOTES: Partial<Record<MechanicProblem, string>> = {
  [MechanicProblem.ENGINE_WONT_START]: 'It cranks but does not start.',
  [MechanicProblem.OVERHEATING]: 'The temperature needle goes into the red.',
  [MechanicProblem.BRAKES]: 'The brake pedal feels soft.',
  [MechanicProblem.ELECTRICAL]: 'The lights and the horn stopped working.',
  [MechanicProblem.STRANGE_NOISE]: 'A knocking noise from the front.',
};

function detailsFor(
  service: ServiceCode,
  customer: HistoryCustomer,
  n: number,
  plan: HistoryPlan,
): RequestDetails {
  switch (service) {
    case ServiceCode.FUEL:
      return {
        litres: customer.bike ? pick([2, 3, 4], n) : pick([3, 5, 4, 6, 8], n),
        fuelType: customer.fuelType,
      };
    case ServiceCode.TYRE:
      return customer.bike
        ? {
            tyrePosition: pick([TyrePosition.FRONT, TyrePosition.REAR], n),
            tubeType: TubeType.TUBE,
            problem: TyreProblem.PUNCTURE,
          }
        : {
            tyrePosition: pick(
              [
                TyrePosition.FRONT_LEFT,
                TyrePosition.REAR_RIGHT,
                TyrePosition.FRONT_RIGHT,
                TyrePosition.REAR_LEFT,
              ],
              n,
            ),
            tubeType: TubeType.TUBELESS,
            problem: pick(
              [
                TyreProblem.PUNCTURE,
                TyreProblem.LOW_PRESSURE,
                TyreProblem.PUNCTURE,
                TyreProblem.CHANGE_TO_SPARE,
              ],
              n,
            ),
          };
    case ServiceCode.BATTERY:
      return {
        batteryService:
          n % 4 === 0 ? BatteryService.REPLACEMENT : BatteryService.JUMP_START,
      };
    case ServiceCode.MECHANIC: {
      const problem = pick(Object.keys(MECHANIC_NOTES) as MechanicProblem[], n);
      return { problem, notes: MECHANIC_NOTES[problem] };
    }
    case ServiceCode.TOWING: {
      const workshop = pick(plan.workshops, n);
      return {
        dropOffAddress: workshop.address,
        dropOffLat: workshop.lat,
        dropOffLng: workshop.lng,
        towDistanceKm: pick([6.5, 8.9, 11.2, 4.8], n),
      };
    }
  }
}

// The plan -> one ServiceRequestRow per job. Pure (no database, no clock),
// so the unit test can check the result directly.
export function buildHistory(
  plan: HistoryPlan,
  customers: HistoryCustomer[],
  waiting: HistoryCustomer[],
): ServiceRequestRow[] {
  const rows: ServiceRequestRow[] = [];
  const nextProvider: Partial<Record<ServiceCode, number>> = {};
  const providerFor = (service: ServiceCode) => {
    const turn = nextProvider[service] ?? 0;
    nextProvider[service] = turn + 1;
    return pick(plan.providers[service], turn);
  };
  let n = 0; // the running number of the job: drives every rotation
  let waitingTurn = 0;

  for (const day of plan.days) {
    const kinds: Kind[] = [
      ...Array<Kind>(day.completed ?? 0).fill('completed'),
      ...Array<Kind>(day.cancelled ?? 0).fill('cancelled'),
      ...Array<Kind>(day.open ?? 0).fill('open'),
    ];
    kinds.forEach((kind, slot) => {
      n++;
      // Who books: a waiting customer for an open job, else the next one
      // whose vehicle fits the service
      let customer: HistoryCustomer;
      let service = pick(plan.services, n);
      if (kind === 'open') {
        customer = waiting[waitingTurn++];
        if (!customer) {
          throw new Error('history.json: one waiting customer per open job');
        }
        for (let s = n; !fits(service, customer); s++) {
          service = pick(plan.services, s);
        }
      } else {
        let c = n;
        while (!fits(service, pick(customers, c))) c++;
        customer = pick(customers, c);
      }

      // When: today's jobs "x minutes ago", older ones "n days ago at hh:mm"
      const when: DemoMoment =
        day.daysAgo === 0
          ? { minutesAgo: pick(plan.minutesAgoToday, slot) }
          : { daysAgo: day.daysAgo, time: pick(plan.times, n) };
      const place = pick(plan.places, n);
      const distanceKm = pick([1.2, 2.4, 0.8, 3.1, 1.7, 2.9, 4.2, 1.5], n);
      const etaMinutes = Math.round(distanceKm * 2.2) + 2;
      const details = detailsFor(service, customer, n, plan);

      const row: ServiceRequestRow = {
        key: `${String(day.daysAgo).padStart(2, '0')}-${slot + 1}-${service.toLowerCase()}-${kind}`,
        customer: customer.email,
        plateNumber: customer.plateNumber,
        service,
        status: RequestStatus.SEARCHING,
        ...when,
        address: place.address,
        lat: place.lat,
        lng: place.lng,
        details,
        distanceKm,
        etaMinutes,
      };

      if (kind === 'completed') {
        row.status = RequestStatus.COMPLETED;
        row.provider = providerFor(service);
        // most on time, some a little early, every 5th one late
        row.arrivalMinutes =
          n % 5 === 0
            ? etaMinutes + 4
            : n % 3 === 0
              ? Math.max(2, etaMinutes - 1)
              : etaMinutes;
        // No WALLET: these customers got no wallet top-up
        row.payments = {
          service: pick(
            [
              PaymentMethod.CASH,
              PaymentMethod.CARD,
              PaymentMethod.JAZZCASH,
              PaymentMethod.EASYPAISA,
              PaymentMethod.CASH,
            ],
            n,
          ),
        };
        if (service === ServiceCode.FUEL) {
          row.litresDelivered = details.litres; // the full order
          row.payments.fuel = pick(
            [
              PaymentMethod.CASH,
              PaymentMethod.CARD,
              PaymentMethod.CASH,
              PaymentMethod.JAZZCASH,
            ],
            n,
          );
        }
        if (n % 3 !== 2) row.review = pick(plan.reviews, n); // 2 in 3 rate the job
      } else if (kind === 'cancelled') {
        row.status = RequestStatus.CANCELLED;
        row.cancellationReason = pick(plan.cancelReasons, n);
        // half are cancelled while searching, half after a provider accepted
        if (n % 2 === 0) {
          row.cancelledAfter = RequestStatus.SEARCHING;
        } else {
          row.cancelledAfter = RequestStatus.ACCEPTED;
          row.provider = providerFor(service);
        }
      }
      rows.push(row);
    });
  }
  return rows;
}
