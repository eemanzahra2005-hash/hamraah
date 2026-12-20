// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// npm run seed
// Fills the database with demo data. The data lives in backend/data/*.json
// and is read with Node's fs module. Safe to run again and again: every
// record is looked up first and only created if it is missing, so nothing
// is duplicated and rows you edited are left alone.
// Exception (Day 2): the LOGIN of every demo account is repaired on each run
// (password back to Demo@123, account active again), so the demo logins
// always work, even after you tested "change password" or "deactivate user".
// Exception (Day 3): the APPROVAL status of every demo partner and provider
// is repaired too: the normal ones are APPROVED (by the demo admin), and the
// 3 demo applications go back to PENDING, so the admin demo can be repeated.
// Day 4: a few FINISHED service requests (3 completed, 1 cancelled) with
// their offer and full status history, so "my requests", the partner list
// and the admin list are not empty. Priced by the real PRICING_STRATEGY.
// Day 5: the commission setting, a flagged low-rated provider, recent jobs
// for the leaderboard, and for every completed demo request its payments,
// wallet ledger (through the real WalletService.post), earning and review.
// Each is created once: a request that already has payments is skipped.
// Day 14: the steps below are EXPORTED and take their rows as a parameter,
// so `npm run seed:demo` (seed-demo.ts + seed-showcase.ts) adds more demo
// jobs through exactly the same code. They now also handle jobs that are
// still running (SEARCHING ... IN_PROGRESS) and fuel receipt checks.
import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcryptjs';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  DataSource,
  DeepPartial,
  EntityManager,
  EntityTarget,
  FindOptionsWhere,
  ObjectLiteral,
} from 'typeorm';
import { AppModule } from '../app.module';
import { VerifiableEntity } from '../common/entities/verifiable.entity';
import {
  ContactRelation,
  FuelType,
  OfferStatus,
  PartnerType,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  ProviderVehicleType,
  RequestStatus,
  Role,
  ServiceCode,
  SettingKey,
  Transmission,
  VehicleType,
  VerificationStatus,
  WalletTransactionType,
} from '../common/enums';
import { subtractMoney } from '../common/money';
import { EmergencyContact } from '../emergency-contacts/entities/emergency-contact.entity';
import { Partner } from '../partners/entities/partner.entity';
import { DEFAULT_PARTNER_SERVICES } from '../partners/partner-services';
import { EarningsService } from '../payments/earnings.service';
import { Payment } from '../payments/entities/payment.entity';
import { isGatewayMethod } from '../payments/gateway/payment-gateway.interface';
import { fuelCostOf } from '../payments/payment-rules';
import { WalletTransaction } from '../payments/entities/wallet-transaction.entity';
import { WalletEntry, WalletService } from '../payments/wallet.service';
import { PRICING_STRATEGY } from '../pricing/pricing.constants';
import type { PricingStrategy } from '../pricing/pricing-strategy.interface';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import {
  compareReceipt,
  expectedFromRequest,
  RECEIPT_TOLERANCE_PERCENT,
} from '../receipts/receipt-check';
import { RequestOffer } from '../requests/entities/request-offer.entity';
import { RequestStatusHistory } from '../requests/entities/request-status-history.entity';
import {
  ReceiptCheck,
  RequestDetails,
  ServiceRequest,
} from '../requests/entities/service-request.entity';
import { cancellationFeeApplies } from '../requests/request-state-machine';
import { buildPriceInput, generateOtp } from '../requests/request-utils';
import { Review } from '../reviews/entities/review.entity';
import { addRating, shouldFlag } from '../reviews/rating-math';
import { ServiceType } from '../service-types/entities/service-type.entity';
import { Setting } from '../settings/entities/setting.entity';
import { SettingsService } from '../settings/settings.service';
import { UPLOADS_DIR, UPLOADS_URL_PREFIX } from '../uploads/uploads.constants';
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehicleSpec } from '../vehicles/entities/vehicle-spec.entity';
import {
  DemoMoment,
  momentToDate,
  otpCheckedAt,
  stepsUpTo,
} from './seed-rules';

// backend/data (this file runs from backend/dist/database)
export const DATA_DIR = path.join(__dirname, '..', '..', 'data');
export const DEMO_PASSWORD = 'Demo@123';

// Day 14: the picture used for the seeded fuel receipts (the same file the
// Postman upload test sends: 3.00 L of petrol for Rs 796.35)
const SAMPLE_RECEIPT = path.join(
  DATA_DIR,
  '..',
  'postman',
  'sample-fuel-receipt.png',
);

// ---------- Shape of each JSON file ----------
interface ServiceTypeRow {
  code: ServiceCode;
  name: string;
  description: string;
  baseFee: number;
  perKmRate: number;
}
interface SettingRow {
  key: string;
  value: string;
  description: string;
}
export interface VehicleSpecRow {
  type: VehicleType;
  make: string;
  model: string;
  engineCc: number;
  fuelType: FuelType;
  transmission: Transmission;
  tankCapacity: number;
  tyreSize: string;
}
interface UserRow {
  name: string;
  email: string;
  phone: string;
  role: Role;
  city: string;
}
export interface DemoUserRow extends UserRow {
  vehicle?: {
    make: string;
    model: string;
    year: number;
    plateNumber: string;
    colour: string;
  };
  emergencyContacts?: {
    name: string;
    phone: string;
    relation: ContactRelation;
  }[];
}
interface PartnerRow {
  key: string; // short id used by providers.json to link riders to their pump
  businessName: string;
  type: PartnerType;
  area: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  phone: string;
  owner: { name: string; email: string; phone: string };
  verificationStatus?: VerificationStatus; // default APPROVED (Day 3)
}
interface ProviderRow {
  name: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  lat: number;
  lng: number;
  cnicNumber: string;
  vehicleType: ProviderVehicleType;
  services: ServiceCode[];
  partner: string | null; // key from petrol-pumps.json, or null if independent
  isOnline: boolean;
  ratingAvg: number;
  ratingCount: number;
  verificationStatus?: VerificationStatus; // default APPROVED (Day 3)
}

// Day 4: a finished demo request (data/service-requests.json).
// Day 14: any status (data/showcase.json also has running jobs). When it
// was booked: "daysAgo" + "time" (Pakistan time), or "minutesAgo".
export interface ServiceRequestRow extends DemoMoment {
  key: string; // becomes the share token "seed-<key>", so it is created once
  customer: string; // email
  plateNumber: string;
  service: ServiceCode;
  provider?: string; // email; missing = nobody has accepted the job
  status: RequestStatus;
  cancelledAfter?: RequestStatus; // CANCELLED: the last status before it
  cancellationReason?: string;
  address: string;
  lat: number;
  lng: number;
  details: RequestDetails;
  litresDelivered?: number; // FUEL
  distanceKm: number;
  etaMinutes: number;
  // Day 5
  arrivalMinutes?: number; // how long the trip really took (default: the ETA)
  payments?: { fuel?: PaymentMethod; service: PaymentMethod };
  review?: { rating: number; comment: string };
  // Day 14 (showcase only):
  // providers who were offered a job that NOBODY accepted (status SEARCHING)
  offers?: {
    provider: string; // email
    status: OfferStatus.EXPIRED | OfferStatus.REJECTED;
    distanceKm: number;
    etaMinutes: number;
    rejectReason?: string;
  }[];
  // ON_THE_WAY: where the provider is right now (shown on the live map)
  providerAt?: { lat: number; lng: number; heading: number };
  // COMPLETED fuel job: what OCR "read" on the pump receipt. The seed runs
  // the real compareReceipt() on it, so MATCH / MISMATCH / UNREADABLE and
  // the notes come from the same rule as a real upload.
  receipt?: {
    litresRead: number | null;
    amountRead: number | null;
    ocrConfidence: number;
    ocrText: string;
  };
}

// One line of the "demo logins" table printed at the end
export interface LoginRow {
  role: string;
  name: string;
  email: string;
  details: string;
}

// ---------- Helpers ----------

// Read and parse one JSON file from backend/data using Node's fs module
export function readJson<T>(fileName: string): T {
  const filePath = path.join(DATA_DIR, fileName);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Seed file not found: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
}

// How many rows were created vs. already there (printed at the end).
// "repaired" is only used for demo accounts whose login was fixed.
export const summary: Record<
  string,
  { created: number; existing: number; repaired: number }
> = {};

// Return the row matching "where"; create it only if it does not exist.
// This is what makes the seed safe to run more than once.
// (NoInfer: TypeScript takes T from the entity class, not from the JSON data.)
export async function findOrCreate<T extends ObjectLiteral>(
  manager: EntityManager,
  entity: EntityTarget<T>,
  label: string,
  where: NoInfer<FindOptionsWhere<T>>,
  data: NoInfer<DeepPartial<T>>,
): Promise<T> {
  const repo = manager.getRepository(entity);
  summary[label] ??= { created: 0, existing: 0, repaired: 0 };

  const existing = await repo.findOne({ where });
  if (existing) {
    summary[label].existing++;
    return existing;
  }

  summary[label].created++;
  return repo.save(repo.create(data));
}

// Login account. Emails are stored in lower case so login is case-insensitive.
// New account: created with the bcrypt hash of Demo@123 (never the plain text).
// Existing account: its LOGIN is repaired so it always works with Demo@123:
// - password reset if it no longer matches Demo@123 (e.g. after "change password")
// - re-activated if an admin deactivated it
// - "0300-1234567" phones from Day 1 lose the dash (new 03XXXXXXXXX format)
// Other fields you edited (name, city...) are left alone.
export async function findOrCreateUser(
  manager: EntityManager,
  row: UserRow,
  passwordHash: string,
): Promise<User> {
  const repo = manager.getRepository(User);
  const email = row.email.toLowerCase();
  summary['Users'] ??= { created: 0, existing: 0, repaired: 0 };

  // passwordHash has select: false, so it is added to the query explicitly
  const existing = await repo
    .createQueryBuilder('user')
    .addSelect('user.passwordHash')
    .where('user.email = :email', { email })
    .getOne();

  if (!existing) {
    summary['Users'].created++;
    return repo.save(repo.create({ ...row, email, passwordHash }));
  }
  summary['Users'].existing++;

  const fixes: Partial<User> = {};
  if (!(await bcrypt.compare(DEMO_PASSWORD, existing.passwordHash))) {
    fixes.passwordHash = passwordHash;
  }
  if (!existing.isActive) {
    fixes.isActive = true;
  }
  const cleanPhone = existing.phone.replace(/[\s-]/g, '');
  if (cleanPhone !== existing.phone) {
    fixes.phone = cleanPhone;
  }

  if (Object.keys(fixes).length > 0) {
    await repo.update(existing.id, fixes);
    Object.assign(existing, fixes);
    summary['Users'].repaired++;
  }
  return existing;
}

// Day 3: the approval columns for a demo partner / provider.
// APPROVED = approved by the demo admin (who and when are saved, like a
// real decision). PENDING = a fresh application with no decision yet.
function verificationFields(
  status: VerificationStatus,
  admin: User,
): Partial<VerifiableEntity> {
  return status === VerificationStatus.APPROVED
    ? {
        verificationStatus: status,
        verifiedBy: admin,
        verifiedAt: new Date(),
        rejectionReason: null,
      }
    : {
        verificationStatus: status,
        verifiedBy: null,
        verifiedAt: null,
        rejectionReason: null,
      };
}

// Day 3: puts an EXISTING demo partner / provider back to its status from the
// JSON file (e.g. after you rejected it in Swagger). Counted as "repaired".
async function repairVerification(
  manager: EntityManager,
  label: string,
  record: VerifiableEntity,
  expected: VerificationStatus,
  admin: User,
) {
  const isCorrect =
    record.verificationStatus === expected &&
    // approved ones must say when; pending ones must have no decision yet
    (expected === VerificationStatus.APPROVED) === (record.verifiedAt !== null);
  if (isCorrect) {
    return;
  }

  Object.assign(record, verificationFields(expected, admin));
  // A pending provider cannot be online (only approved providers can work)
  if (
    record instanceof ProviderProfile &&
    expected !== VerificationStatus.APPROVED
  ) {
    record.isOnline = false;
  }
  await manager.save(record);
  summary[label].repaired++;
}

// Day 11: a demo business without "services offered" (created before Day 11)
// gets the default services of its type (DEFAULT_PARTNER_SERVICES).
async function repairPartnerServices(
  manager: EntityManager,
  partner: Partner,
  serviceTypes: Map<ServiceCode, ServiceType>,
) {
  const current = await manager.findOne(Partner, {
    where: { id: partner.id },
    relations: { services: true },
  });
  if (!current || current.services.length > 0) return;
  current.services = DEFAULT_PARTNER_SERVICES[current.type]
    .map((code) => serviceTypes.get(code))
    .filter((serviceType): serviceType is ServiceType => !!serviceType);
  await manager.save(current);
  summary['Partners'].repaired++;
}

// ---------- Seed steps ----------

async function seedServiceTypes(manager: EntityManager) {
  const byCode = new Map<ServiceCode, ServiceType>();
  for (const row of readJson<ServiceTypeRow[]>('service-types.json')) {
    const serviceType = await findOrCreate(
      manager,
      ServiceType,
      'Service types',
      { code: row.code },
      row,
    );
    byCode.set(row.code, serviceType);
  }
  return byCode;
}

async function seedSettings(manager: EntityManager) {
  for (const row of readJson<SettingRow[]>('settings.json')) {
    await findOrCreate(manager, Setting, 'Settings', { key: row.key }, row);
  }
}

async function seedVehicleSpecs(manager: EntityManager) {
  const byName = new Map<string, VehicleSpec>(); // "Suzuki Alto" -> spec
  for (const row of readJson<VehicleSpecRow[]>('vehicle-catalogue.json')) {
    const spec = await findOrCreate(
      manager,
      VehicleSpec,
      'Vehicle specs',
      { make: row.make, model: row.model },
      row,
    );
    byName.set(`${row.make} ${row.model}`, spec);
  }
  return byName;
}

// Admin + customers, one vehicle for each customer and their emergency contacts.
// Returns the admin account (Day 3: it is saved as "verified by" on the demo
// partners and providers).
async function seedDemoUsers(
  manager: EntityManager,
  passwordHash: string,
  specs: Map<string, VehicleSpec>,
  logins: LoginRow[],
): Promise<User> {
  const users = await seedUserRows(
    manager,
    readJson<DemoUserRow[]>('demo-users.json'),
    'demo-users.json',
    { passwordHash, specs, logins },
  );
  const admin = users.find((user) => user.role === Role.ADMIN);
  if (!admin) {
    throw new Error('demo-users.json must contain an ADMIN account');
  }
  return admin;
}

// Day 14: the loop of seedDemoUsers on its own, so the showcase customers
// (data/showcase.json) are created by the same code: account, vehicle and
// emergency contacts, each found first and only created when missing.
export async function seedUserRows(
  manager: EntityManager,
  rows: DemoUserRow[],
  fileName: string,
  options: {
    passwordHash: string;
    specs: Map<string, VehicleSpec>;
    logins: LoginRow[];
  },
): Promise<User[]> {
  const { passwordHash, specs, logins } = options;
  const users: User[] = [];
  for (const { vehicle, emergencyContacts, ...userRow } of rows) {
    const user = await findOrCreateUser(manager, userRow, passwordHash);
    users.push(user);
    let details = userRow.role === Role.ADMIN ? 'Full access' : userRow.city;

    if (vehicle) {
      const spec = specs.get(`${vehicle.make} ${vehicle.model}`);
      if (!spec) {
        throw new Error(
          `${fileName}: "${vehicle.make} ${vehicle.model}" is not in vehicle-catalogue.json`,
        );
      }
      await findOrCreate(
        manager,
        Vehicle,
        'Vehicles',
        { plateNumber: vehicle.plateNumber },
        { ...vehicle, owner: user, spec },
      );
      details = `${vehicle.make} ${vehicle.model} (${vehicle.plateNumber})`;
    }

    // Emergency contacts (Day 2), matched by user + phone like the unique index
    for (const contact of emergencyContacts ?? []) {
      await findOrCreate(
        manager,
        EmergencyContact,
        'Emergency contacts',
        { userId: user.id, phone: contact.phone },
        { ...contact, userId: user.id },
      );
    }

    logins.push({
      role: userRow.role,
      name: user.name,
      email: user.email,
      details,
    });
  }
  return users;
}

// Petrol pumps and workshops, each with its own PARTNER owner account.
// APPROVED unless the JSON row says "verificationStatus": "PENDING".
async function seedPartners(
  manager: EntityManager,
  passwordHash: string,
  admin: User,
  logins: LoginRow[],
  serviceTypes: Map<ServiceCode, ServiceType>,
) {
  const byKey = new Map<string, Partner>();
  for (const row of readJson<PartnerRow[]>('petrol-pumps.json')) {
    const owner = await findOrCreateUser(
      manager,
      { ...row.owner, role: Role.PARTNER, city: row.city },
      passwordHash,
    );

    const status = row.verificationStatus ?? VerificationStatus.APPROVED;
    const partner = await findOrCreate(
      manager,
      Partner,
      'Partners',
      { owner: { id: owner.id } },
      {
        owner,
        businessName: row.businessName,
        type: row.type,
        area: row.area,
        address: row.address,
        lat: row.lat,
        lng: row.lng,
        phone: row.phone,
        ...verificationFields(status, admin),
      },
    );
    await repairVerification(manager, 'Partners', partner, status, admin);
    await repairPartnerServices(manager, partner, serviceTypes);
    byKey.set(row.key, partner);

    logins.push({
      role: Role.PARTNER,
      name: owner.name,
      email: owner.email,
      details: `${partner.businessName}${status === VerificationStatus.APPROVED ? '' : ` | ${status}`}`,
    });
  }
  return byKey;
}

// Field workers: APPROVED (unless the JSON row says PENDING), about half
// online, fuel riders linked to their pump
async function seedProviders(
  manager: EntityManager,
  passwordHash: string,
  serviceTypes: Map<ServiceCode, ServiceType>,
  partners: Map<string, Partner>,
  admin: User,
  logins: LoginRow[],
) {
  for (const row of readJson<ProviderRow[]>('providers.json')) {
    const user = await findOrCreateUser(
      manager,
      {
        name: row.name,
        email: row.email,
        phone: row.phone,
        role: Role.PROVIDER,
        city: row.city,
      },
      passwordHash,
    );

    // Turn the service codes and partner key from the JSON into database rows
    const services = row.services.map((code) => {
      const serviceType = serviceTypes.get(code);
      if (!serviceType) {
        throw new Error(
          `providers.json: unknown service "${code}" (${row.email})`,
        );
      }
      return serviceType;
    });
    const partner = row.partner ? partners.get(row.partner) : null;
    if (partner === undefined) {
      throw new Error(
        `providers.json: unknown partner "${row.partner}" (${row.email})`,
      );
    }

    const status = row.verificationStatus ?? VerificationStatus.APPROVED;
    const provider = await findOrCreate(
      manager,
      ProviderProfile,
      'Provider profiles',
      { user: { id: user.id } },
      {
        user,
        partner,
        services,
        vehicleType: row.vehicleType,
        cnicNumber: row.cnicNumber,
        ...verificationFields(status, admin),
        // only approved providers can be online (see ApprovedGuard)
        isOnline: status === VerificationStatus.APPROVED && row.isOnline,
        currentLat: row.lat,
        currentLng: row.lng,
        ratingAvg: row.ratingAvg,
        ratingCount: row.ratingCount,
        // Day 5: e.g. Nasir (2.7 from 11 reviews) starts flagged
        isFlagged: shouldFlag(row),
        flaggedAt: shouldFlag(row) ? new Date() : null,
      },
    );
    await repairVerification(
      manager,
      'Provider profiles',
      provider,
      status,
      admin,
    );

    const state =
      status === VerificationStatus.APPROVED
        ? row.isOnline
          ? 'online'
          : 'offline'
        : status;
    logins.push({
      role: Role.PROVIDER,
      name: user.name,
      email: user.email,
      details: `${row.services.join('+')} | ${row.area} | ${state}`,
    });
  }
}

// Day 4: finished requests with their accepted offer and full timeline.
// Found by their share token "seed-<key>", so each is created only once.
// The timestamps are set by hand (createdAt can be given on insert), so
// the history looks like a real job: accepted after 1 minute, and so on.
// Day 14: rows and token prefix are parameters ("demo-<key>" for the
// showcase), and a job may still be running: SEARCHING (nobody accepted,
// with the offers that expired), ACCEPTED, ON_THE_WAY (with the rider's
// position for the live map), ARRIVED or IN_PROGRESS.
export async function seedServiceRequests(
  manager: EntityManager,
  pricing: PricingStrategy,
  cancellationFee: number,
  rows: ServiceRequestRow[],
  tokenPrefix: string,
) {
  const label = 'Service requests';
  summary[label] ??= { created: 0, existing: 0, repaired: 0 };

  for (const row of rows) {
    const shareToken = `${tokenPrefix}-${row.key}`;
    if (await manager.existsBy(ServiceRequest, { shareToken })) {
      summary[label].existing++;
      continue;
    }

    const customer = await manager.findOneBy(User, { email: row.customer });
    const vehicle = await manager.findOne(Vehicle, {
      where: { plateNumber: row.plateNumber },
      relations: { spec: true },
    });
    const serviceType = await manager.findOneBy(ServiceType, {
      code: row.service,
    });
    const provider = row.provider
      ? await manager.findOne(ProviderProfile, {
          where: { user: { email: row.provider } },
          relations: { user: true, partner: true },
        })
      : null;
    if (!customer || !vehicle || !serviceType || (row.provider && !provider)) {
      throw new Error(`"${row.key}" refers to missing demo data`);
    }
    // Only a job that nobody has accepted yet can be without a provider
    const waiting =
      row.status === RequestStatus.SEARCHING ||
      (row.status === RequestStatus.CANCELLED &&
        row.cancelledAfter === RequestStatus.SEARCHING);
    if (!provider && !waiting) {
      throw new Error(`"${row.key}": a ${row.status} job needs a provider`);
    }
    if (row.offers && provider) {
      throw new Error(`"${row.key}": "offers" is only for a job nobody took`);
    }

    // Priced exactly like a real booking, at the time it was booked
    const bookedAt = momentToDate(row);
    const at = (minutes: number) =>
      new Date(bookedAt.getTime() + minutes * 60_000);
    const quote = await pricing.calculate(
      buildPriceInput(serviceType, row.details, row.distanceKm, bookedAt),
    );
    const completed = row.status === RequestStatus.COMPLETED;
    const cancelled = row.status === RequestStatus.CANCELLED;
    const final =
      row.litresDelivered !== undefined
        ? pricing.withDeliveredLitres(quote, row.litresDelivered)
        : quote;
    const fee =
      cancelled &&
      row.cancelledAfter &&
      cancellationFeeApplies(row.cancelledAfter)
        ? cancellationFee
        : 0;

    // The full happy path: status, minutes after booking, done by, note.
    // stepsUpTo() then keeps the part this job has really done.
    const eta = row.etaMinutes;
    // Day 5: the real trip time (the leaderboard compares it with the ETA)
    const trip = row.arrivalMinutes ?? eta;
    const byCustomer = customer;
    const byProvider = provider?.user ?? null;
    const providerName = byProvider?.name ?? '';
    type Step = {
      status: RequestStatus;
      minute: number;
      by: User | null;
      note: string | null;
    };
    const step = (
      status: RequestStatus,
      minute: number,
      by: User | null,
      note: string | null = null,
    ): Step => ({ status, minute, by, note });
    const steps: Step[] = [
      step(
        RequestStatus.REQUESTED,
        0,
        byCustomer,
        `${serviceType.name} requested`,
      ),
      step(
        RequestStatus.SEARCHING,
        0,
        null,
        'Looking for the best provider nearby',
      ),
      step(
        RequestStatus.ACCEPTED,
        1,
        byProvider,
        `Accepted by ${providerName} (ETA ${eta} min)`,
      ),
      step(RequestStatus.ON_THE_WAY, 2, byProvider),
      step(RequestStatus.ARRIVED, 2 + trip, byProvider),
      step(
        RequestStatus.ARRIVED,
        3 + trip,
        byProvider,
        'OTP verified: the customer confirmed the provider',
      ),
      step(RequestStatus.IN_PROGRESS, 4 + trip, byProvider),
      step(
        RequestStatus.COMPLETED,
        16 + trip,
        byProvider,
        `Job completed. Final price PKR ${final.total}` +
          (row.litresDelivered !== undefined
            ? ` (${row.litresDelivered} L delivered)`
            : ''),
      ),
    ];
    const timeline = stepsUpTo(steps, row.status, row.cancelledAfter);
    if (cancelled) {
      timeline.push(
        step(
          RequestStatus.CANCELLED,
          timeline[timeline.length - 1].minute + 4,
          byCustomer,
          fee > 0
            ? `${row.cancellationReason} (cancellation fee PKR ${fee})`
            : (row.cancellationReason ?? null),
        ),
      );
    }
    // Day 14: offers that nobody took (45 s each), then "no provider"
    const offerAt = (index: number) => 0.25 + index * 0.8;
    const noProviderMinute =
      row.status === RequestStatus.SEARCHING && !provider
        ? offerAt(row.offers?.length ?? 0) + 0.1
        : null;
    const endedAt = at(
      noProviderMinute ?? timeline[timeline.length - 1].minute,
    );
    if (endedAt.getTime() > Date.now()) {
      throw new Error(
        `"${row.key}": its timeline ends in the future; book it earlier (a bigger "minutesAgo")`,
      );
    }

    // Where the provider is now (the live map): on the road for ON_THE_WAY,
    // at the customer once arrived. Finished jobs keep no position.
    const atCustomer =
      row.status === RequestStatus.ARRIVED ||
      row.status === RequestStatus.IN_PROGRESS;
    const position =
      row.status === RequestStatus.ON_THE_WAY && row.providerAt
        ? row.providerAt
        : atCustomer
          ? { lat: row.lat, lng: row.lng, heading: null }
          : null;

    const details =
      row.litresDelivered !== undefined
        ? { ...row.details, litresDelivered: row.litresDelivered }
        : row.details;
    const request = await manager.save(
      manager.create(ServiceRequest, {
        customerId: customer.id,
        vehicle,
        serviceType,
        providerId: provider?.id ?? null,
        partnerId: provider?.partner?.id ?? null,
        details,
        lat: row.lat,
        lng: row.lng,
        address: row.address,
        city: customer.city,
        status: row.status,
        priceBreakdown: completed ? final.breakdown : quote.breakdown,
        priceEstimate: quote.total,
        finalPrice: completed ? final.total : null,
        distanceKm: row.distanceKm,
        etaMinutes: eta,
        providerLat: position?.lat ?? null,
        providerLng: position?.lng ?? null,
        providerHeading: position?.heading ?? null,
        providerLocationAt: position ? new Date() : null,
        otpCode: generateOtp(),
        otpVerifiedAt: otpCheckedAt(row.status) ? at(3 + trip) : null,
        shareToken,
        noProviderAvailable: noProviderMinute !== null,
        cancellationReason: cancelled ? (row.cancellationReason ?? null) : null,
        cancellationFee: cancelled ? fee : null,
        cancelledAt: cancelled ? endedAt : null,
        completedAt: completed ? endedAt : null,
        receiptCheck:
          completed && row.receipt
            ? demoReceiptCheck(row, details, final.breakdown, at(21 + trip))
            : null,
        createdAt: bookedAt,
        updatedAt: endedAt,
      }),
    );

    if (provider) {
      await manager.save(
        manager.create(RequestOffer, {
          requestId: request.id,
          providerId: provider.id,
          status: OfferStatus.ACCEPTED,
          round: 1,
          distanceKm: row.distanceKm,
          etaMinutes: eta,
          createdAt: at(0.25),
          expiresAt: at(1),
          respondedAt: at(1),
        }),
      );
    }
    for (const [index, offer] of (row.offers ?? []).entries()) {
      const asked = await manager.findOne(ProviderProfile, {
        where: { user: { email: offer.provider } },
      });
      if (!asked) {
        throw new Error(`"${row.key}": unknown provider ${offer.provider}`);
      }
      const sentAt = at(offerAt(index));
      await manager.save(
        manager.create(RequestOffer, {
          requestId: request.id,
          providerId: asked.id,
          status: offer.status,
          round: 1,
          distanceKm: offer.distanceKm,
          etaMinutes: offer.etaMinutes,
          rejectReason: offer.rejectReason ?? null,
          createdAt: sentAt,
          expiresAt: new Date(sentAt.getTime() + 45_000),
          // a NO is an answer; an expired offer was never answered
          respondedAt:
            offer.status === OfferStatus.REJECTED
              ? new Date(sentAt.getTime() + 20_000)
              : null,
        }),
      );
    }

    for (const { status, minute, by, note } of timeline) {
      await manager.save(
        manager.create(RequestStatusHistory, {
          request,
          status,
          changedBy: by,
          note,
          createdAt: at(minute),
        }),
      );
    }
    if (noProviderMinute !== null) {
      // The same note DispatchService.markNoProvider() writes
      await manager.save(
        manager.create(RequestStatusHistory, {
          request,
          status: RequestStatus.SEARCHING,
          changedBy: null,
          note:
            `No ${row.offers?.length ? 'other ' : ''}provider is available nearby right now. ` +
            `Search again (POST /api/requests/${request.id}/retry) or cancel.`,
          createdAt: endedAt,
        }),
      );
    }
    summary[label].created++;
  }
}

// Day 14: the fuel receipt of a COMPLETED showcase job. The photo is a
// copy of the sample receipt (Node fs), and the result comes from the real
// compareReceipt(): the same 5% rule as POST /requests/:id/fuel-receipt.
function demoReceiptCheck(
  row: ServiceRequestRow,
  details: RequestDetails,
  breakdown: ServiceRequest['priceBreakdown'],
  checkedAt: Date,
): ReceiptCheck {
  const read = row.receipt!;
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const fileName = `receipt-demo-${row.key}.png`;
  fs.copyFileSync(SAMPLE_RECEIPT, path.join(UPLOADS_DIR, fileName));

  const expected = expectedFromRequest(details, breakdown);
  const { status, notes } = compareReceipt(
    { litres: read.litresRead, amount: read.amountRead },
    expected,
  );
  return {
    status,
    litresRead: read.litresRead,
    amountRead: read.amountRead,
    expectedLitres: expected.litres,
    expectedAmount: expected.amount,
    tolerancePercent: RECEIPT_TOLERANCE_PERCENT,
    notes,
    imageUrl: `${UPLOADS_URL_PREFIX}${fileName}`,
    ocrConfidence: read.ocrConfidence,
    ocrText: read.ocrText,
    checkedAt: checkedAt.toISOString(),
  };
}

// ---------- Day 5: payments, wallet, earnings and reviews ----------

// Opening wallet balance of each demo customer (a simulated card top-up
// 12 days ago), so the demo wallet payments below have money to spend
const SEED_TOP_UPS = [
  { email: 'ayesha@hamraah.pk', amount: 5000 },
  { email: 'ali@hamraah.pk', amount: 3000 },
];
const TOP_UP_REASON = 'Opening balance: demo top-up via CARD (seed)';

const shortId = (id: string) => id.slice(0, 8).toUpperCase();

// What a real payment of each method would carry as its reference
function referenceFor(method: PaymentMethod, paymentId: string) {
  if (isGatewayMethod(method)) {
    return `SIM-${method}-${paymentId.replace(/-/g, '').slice(0, 10).toUpperCase()}`;
  }
  return `${method}-${shortId(paymentId)}`; // WALLET-xxxx / CASH-xxxx
}

// For every COMPLETED demo request with "payments" in the JSON:
// 1. the PAID payments (fuel prepay + service), back-dated to the job
// 2. the wallet ledger rows, posted through WalletService.post() (the same
//    method the API uses) in TIME ORDER, so every balanceAfter is right
// 3. the earning + commission (EarningsService, the same code as the API)
// 4. the review, which updates the provider's rating like the API does
// Day 14: rows, token prefix and the opening top-ups are parameters (the
// showcase customers pay by card, mobile wallet or cash, so they need none).
export async function seedPaymentsAndReviews(
  manager: EntityManager,
  wallet: WalletService,
  earnings: EarningsService,
  rows: ServiceRequestRow[],
  tokenPrefix: string,
  topUps: { email: string; amount: number }[],
) {
  for (const label of ['Payments', 'Wallet entries', 'Earnings', 'Reviews']) {
    summary[label] ??= { created: 0, existing: 0, repaired: 0 };
  }
  const walletEntries: (WalletEntry & { at: Date })[] = [];
  const paidRequests: { id: string; at: Date }[] = [];

  for (const row of rows) {
    if (row.status !== RequestStatus.COMPLETED || !row.payments) continue;
    const request = await manager.findOne(ServiceRequest, {
      where: { shareToken: `${tokenPrefix}-${row.key}` },
      relations: { serviceType: true, provider: { user: true } },
    });
    if (!request?.completedAt || !request.provider || !request.finalPrice) {
      throw new Error(`"${row.key}" is not a completed demo request`);
    }
    const completedAt = request.completedAt;
    const minutesAfter = (date: Date, minutes: number) =>
      new Date(date.getTime() + minutes * 60_000);

    // ----- 1. Payments (once per request) -----
    if (await manager.existsBy(Payment, { requestId: request.id })) {
      summary['Payments'].existing++;
    } else {
      const fuelCost = fuelCostOf(request.priceBreakdown);
      const planned: {
        type: PaymentType;
        method: PaymentMethod;
        amount: number;
        paidAt: Date;
      }[] = [];
      if (row.payments.fuel) {
        // A partly delivered order paid in advance would need a refund;
        // the demo keeps it simple: cash is counted for what was delivered.
        if (
          row.payments.fuel !== PaymentMethod.CASH &&
          row.litresDelivered !== undefined &&
          row.litresDelivered < (row.details.litres ?? 0)
        ) {
          throw new Error(
            `"${row.key}" delivered fewer litres; use CASH for its fuel`,
          );
        }
        planned.push({
          type: PaymentType.FUEL_PREPAY,
          method: row.payments.fuel,
          amount: fuelCost,
          // Prepaid half a minute after the rider accepted; cash is counted
          // when the fuel is handed over at the end
          paidAt:
            row.payments.fuel === PaymentMethod.CASH
              ? completedAt
              : minutesAfter(request.createdAt, 1.5),
        });
      }
      planned.push({
        type: PaymentType.SERVICE,
        method: row.payments.service,
        amount: subtractMoney(request.finalPrice, fuelCost),
        paidAt: minutesAfter(completedAt, 2),
      });

      for (const p of planned) {
        const payment = await manager.save(
          manager.create(Payment, {
            requestId: request.id,
            payerId: request.customerId,
            type: p.type,
            method: p.method,
            amount: p.amount,
            status: PaymentStatus.PAID,
            paidAt: p.paidAt,
            // Cash is confirmed by the provider who received it
            confirmedById:
              p.method === PaymentMethod.CASH ? request.provider.user.id : null,
            createdAt: p.paidAt,
            updatedAt: p.paidAt,
          }),
        );
        payment.reference = referenceFor(p.method, payment.id);
        await manager.save(payment);
        summary['Payments'].created++;

        if (p.method === PaymentMethod.WALLET) {
          walletEntries.push({
            userId: request.customerId,
            type: WalletTransactionType.DEBIT,
            amount: p.amount,
            reason: `${p.type === PaymentType.FUEL_PREPAY ? 'Fuel' : 'Service'} for request ${shortId(request.id)}`,
            paymentId: payment.id,
            at: p.paidAt,
          });
        }
      }
      paidRequests.push({
        id: request.id,
        at: planned[planned.length - 1].paidAt,
      });
    }

    // ----- 4. Review (once per request), after the payments above -----
    if (row.review) {
      if (await manager.existsBy(Review, { requestId: request.id })) {
        summary['Reviews'].existing++;
      } else {
        await manager.save(
          manager.create(Review, {
            requestId: request.id,
            providerId: request.provider.id,
            customerId: request.customerId,
            rating: row.review.rating,
            comment: row.review.comment,
            createdAt: minutesAfter(completedAt, 10),
          }),
        );
        // Same maths as POST /api/requests/:id/review
        const provider = await manager.findOneByOrFail(ProviderProfile, {
          id: request.provider.id,
        });
        const rating = addRating(provider, row.review.rating);
        const flagged = shouldFlag(rating);
        await manager.update(ProviderProfile, provider.id, {
          ...rating,
          isFlagged: flagged,
          flaggedAt: flagged ? (provider.flaggedAt ?? new Date()) : null,
        });
        summary['Reviews'].created++;
      }
    }
  }

  // ----- 2. Wallet: opening top-ups first, then everything in time order -----
  const firstDay = new Date(Date.now() - 12 * 24 * 60 * 60 * 1000);
  for (const topUp of topUps) {
    const user = await manager.findOneByOrFail(User, { email: topUp.email });
    const alreadyTopped = await manager.existsBy(WalletTransaction, {
      userId: user.id,
      reason: TOP_UP_REASON,
    });
    if (alreadyTopped) {
      summary['Wallet entries'].existing++;
      continue;
    }
    walletEntries.push({
      userId: user.id,
      type: WalletTransactionType.CREDIT,
      amount: topUp.amount,
      reason: TOP_UP_REASON,
      at: firstDay,
    });
  }
  walletEntries.sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const entry of walletEntries) {
    await wallet.post(entry, manager); // inside THIS seed transaction
    summary['Wallet entries'].created++;
  }

  // ----- 3. Earnings + commission (once per request) -----
  for (const paid of paidRequests) {
    const created = await earnings.recordIfFullyPaid(manager, paid.id, paid.at);
    summary['Earnings'][created ? 'created' : 'existing']++;
  }
}

// ---------- Run ----------

// Day 6: the seeding itself, exported so that the e2e test fills its own
// test database with exactly the same demo data (it passes its running app).
export async function seedDemoData(app: INestApplicationContext) {
  const dataSource = app.get(DataSource);

  // bcrypt hash of the demo password, made once and shared by all demo accounts
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const logins: LoginRow[] = [];

  // Transaction: either everything is saved or nothing is (no half-seeded database)
  await dataSource.transaction(async (manager) => {
    const serviceTypes = await seedServiceTypes(manager);
    await seedSettings(manager);
    const specs = await seedVehicleSpecs(manager);
    const admin = await seedDemoUsers(manager, passwordHash, specs, logins);
    const partners = await seedPartners(
      manager,
      passwordHash,
      admin,
      logins,
      serviceTypes,
    );
    await seedProviders(
      manager,
      passwordHash,
      serviceTypes,
      partners,
      admin,
      logins,
    );
  });

  // Day 4: a SECOND transaction, after the first one is committed. The
  // pricing strategy (taken from Nest's container with its injection token,
  // like any service would get it) reads the settings through its own
  // repository, which cannot see rows of a transaction that is still open.
  const pricing = app.get<PricingStrategy>(PRICING_STRATEGY);
  const cancellationFee = await app
    .get(SettingsService)
    .getNumber(SettingKey.CANCELLATION_FEE);
  await dataSource.transaction((manager) =>
    seedServiceRequests(
      manager,
      pricing,
      cancellationFee,
      readJson<ServiceRequestRow[]>('service-requests.json'),
      'seed',
    ),
  );

  // Day 5: a THIRD transaction, for the same reason: EarningsService reads
  // the commission percent through SettingsService (committed above).
  await dataSource.transaction((manager) =>
    seedPaymentsAndReviews(
      manager,
      app.get(WalletService),
      app.get(EarningsService),
      readJson<ServiceRequestRow[]>('service-requests.json'),
      'seed',
      SEED_TOP_UPS,
    ),
  );
  return { summary, logins };
}

async function seed() {
  // Start Nest WITHOUT the HTTP server. We reuse the same .env, entities and
  // database connection as the API, and synchronize creates the tables on a first run.
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const { logins } = await seedDemoData(app);
    console.log(
      '\nSeed finished. Rows created / already in the database / demo logins repaired:',
    );
    console.table(summary);
    console.log(`\nDemo logins - password for every account: ${DEMO_PASSWORD}`);
    console.table(logins);
  } finally {
    await app.close();
  }
}

// Only when started with "npm run seed", not when the e2e test imports it
if (require.main === module) {
  seed().catch((error: Error) => {
    console.error(`Seed failed: ${error.message}`);
    process.exitCode = 1;
  });
}
