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
import { RequestOffer } from '../requests/entities/request-offer.entity';
import { RequestStatusHistory } from '../requests/entities/request-status-history.entity';
import {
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
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehicleSpec } from '../vehicles/entities/vehicle-spec.entity';

// backend/data (this file runs from backend/dist/database)
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DEMO_PASSWORD = 'Demo@123';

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
interface VehicleSpecRow {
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
interface DemoUserRow extends UserRow {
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

// Day 4: a finished demo request (data/service-requests.json)
interface ServiceRequestRow {
  key: string; // becomes the share token "seed-<key>", so it is created once
  customer: string; // email
  plateNumber: string;
  service: ServiceCode;
  provider: string; // email
  status: RequestStatus.COMPLETED | RequestStatus.CANCELLED;
  cancelledAfter?: RequestStatus; // CANCELLED: the last status before it
  cancellationReason?: string;
  daysAgo: number;
  time: string; // "14:20", Pakistan time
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
}

// One line of the "demo logins" table printed at the end
interface LoginRow {
  role: string;
  name: string;
  email: string;
  details: string;
}

// ---------- Helpers ----------

// Read and parse one JSON file from backend/data using Node's fs module
function readJson<T>(fileName: string): T {
  const filePath = path.join(DATA_DIR, fileName);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Seed file not found: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
}

// How many rows were created vs. already there (printed at the end).
// "repaired" is only used for demo accounts whose login was fixed.
const summary: Record<
  string,
  { created: number; existing: number; repaired: number }
> = {};

// Return the row matching "where"; create it only if it does not exist.
// This is what makes the seed safe to run more than once.
// (NoInfer: TypeScript takes T from the entity class, not from the JSON data.)
async function findOrCreate<T extends ObjectLiteral>(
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
async function findOrCreateUser(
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
  let admin: User | undefined;
  for (const { vehicle, emergencyContacts, ...userRow } of readJson<
    DemoUserRow[]
  >('demo-users.json')) {
    const user = await findOrCreateUser(manager, userRow, passwordHash);
    if (userRow.role === Role.ADMIN) {
      admin = user;
    }
    let details = userRow.role === Role.ADMIN ? 'Full access' : userRow.city;

    if (vehicle) {
      const spec = specs.get(`${vehicle.make} ${vehicle.model}`);
      if (!spec) {
        throw new Error(
          `demo-users.json: "${vehicle.make} ${vehicle.model}" is not in vehicle-catalogue.json`,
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

  if (!admin) {
    throw new Error('demo-users.json must contain an ADMIN account');
  }
  return admin;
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

// Day 4: "3 days ago at 14:20" in Pakistan time (UTC+5)
function pakistanDateTime(daysAgo: number, time: string): Date {
  const day = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  const pktDate = new Date(day.getTime() + 5 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10); // "2026-12-12"
  return new Date(`${pktDate}T${time}:00+05:00`);
}

// Day 4: finished requests with their accepted offer and full timeline.
// Found by their share token "seed-<key>", so each is created only once.
// The timestamps are set by hand (createdAt can be given on insert), so
// the history looks like a real job: accepted after 1 minute, and so on.
async function seedServiceRequests(
  manager: EntityManager,
  pricing: PricingStrategy,
  cancellationFee: number,
) {
  const label = 'Service requests';
  summary[label] ??= { created: 0, existing: 0, repaired: 0 };

  for (const row of readJson<ServiceRequestRow[]>('service-requests.json')) {
    const shareToken = `seed-${row.key}`;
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
    const provider = await manager.findOne(ProviderProfile, {
      where: { user: { email: row.provider } },
      relations: { user: true, partner: true },
    });
    if (!customer || !vehicle || !serviceType || !provider) {
      throw new Error(
        `service-requests.json: "${row.key}" refers to missing demo data`,
      );
    }

    // Priced exactly like a real booking, at the time it was booked
    const bookedAt = pakistanDateTime(row.daysAgo, row.time);
    const at = (minutes: number) =>
      new Date(bookedAt.getTime() + minutes * 60_000);
    const quote = await pricing.calculate(
      buildPriceInput(serviceType, row.details, row.distanceKm, bookedAt),
    );
    const completed = row.status === RequestStatus.COMPLETED;
    const final =
      row.litresDelivered !== undefined
        ? pricing.withDeliveredLitres(quote, row.litresDelivered)
        : quote;
    const fee =
      !completed &&
      row.cancelledAfter &&
      cancellationFeeApplies(row.cancelledAfter)
        ? cancellationFee
        : 0;

    // The timeline: [status, minutes after booking, done by, note]
    const eta = row.etaMinutes;
    // Day 5: the real trip time (the leaderboard compares it with the ETA)
    const trip = row.arrivalMinutes ?? eta;
    const byCustomer = customer;
    const byProvider = provider.user;
    const steps: [RequestStatus, number, User | null, string | null][] = [
      [RequestStatus.REQUESTED, 0, byCustomer, `${serviceType.name} requested`],
      [
        RequestStatus.SEARCHING,
        0,
        null,
        'Looking for the best provider nearby',
      ],
      [
        RequestStatus.ACCEPTED,
        1,
        byProvider,
        `Accepted by ${byProvider.name} (ETA ${eta} min)`,
      ],
      [RequestStatus.ON_THE_WAY, 2, byProvider, null],
      [RequestStatus.ARRIVED, 2 + trip, byProvider, null],
      [
        RequestStatus.ARRIVED,
        3 + trip,
        byProvider,
        'OTP verified: the customer confirmed the provider',
      ],
      [RequestStatus.IN_PROGRESS, 4 + trip, byProvider, null],
      [
        RequestStatus.COMPLETED,
        16 + trip,
        byProvider,
        `Job completed. Final price PKR ${final.total}` +
          (row.litresDelivered !== undefined
            ? ` (${row.litresDelivered} L delivered)`
            : ''),
      ],
    ];
    let timeline = steps;
    if (!completed) {
      // Keep the steps up to the status it was cancelled in, then CANCELLED
      const lastIndex = steps.findIndex(
        ([status]) => status === row.cancelledAfter,
      );
      const lastMinute = steps[lastIndex][1];
      timeline = [
        ...steps.slice(0, lastIndex + 1),
        [
          RequestStatus.CANCELLED,
          lastMinute + 4,
          byCustomer,
          fee > 0
            ? `${row.cancellationReason} (cancellation fee PKR ${fee})`
            : (row.cancellationReason ?? null),
        ],
      ];
    }
    const endedAt = at(timeline[timeline.length - 1][1]);

    const request = await manager.save(
      manager.create(ServiceRequest, {
        customerId: customer.id,
        vehicle,
        serviceType,
        providerId: provider.id,
        partnerId: provider.partner?.id ?? null,
        details:
          row.litresDelivered !== undefined
            ? { ...row.details, litresDelivered: row.litresDelivered }
            : row.details,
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
        otpCode: generateOtp(),
        otpVerifiedAt: completed ? at(3 + trip) : null,
        shareToken,
        cancellationReason: completed ? null : (row.cancellationReason ?? null),
        cancellationFee: completed ? null : fee,
        cancelledAt: completed ? null : endedAt,
        completedAt: completed ? endedAt : null,
        createdAt: bookedAt,
        updatedAt: endedAt,
      }),
    );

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

    for (const [status, minutes, changedBy, note] of timeline) {
      await manager.save(
        manager.create(RequestStatusHistory, {
          request,
          status,
          changedBy,
          note,
          createdAt: at(minutes),
        }),
      );
    }
    summary[label].created++;
  }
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
async function seedPaymentsAndReviews(
  manager: EntityManager,
  wallet: WalletService,
  earnings: EarningsService,
) {
  for (const label of ['Payments', 'Wallet entries', 'Earnings', 'Reviews']) {
    summary[label] ??= { created: 0, existing: 0, repaired: 0 };
  }
  const walletEntries: (WalletEntry & { at: Date })[] = [];
  const paidRequests: { id: string; at: Date }[] = [];

  for (const row of readJson<ServiceRequestRow[]>('service-requests.json')) {
    if (row.status !== RequestStatus.COMPLETED || !row.payments) continue;
    const request = await manager.findOne(ServiceRequest, {
      where: { shareToken: `seed-${row.key}` },
      relations: { serviceType: true, provider: { user: true } },
    });
    if (!request?.completedAt || !request.provider || !request.finalPrice) {
      throw new Error(
        `service-requests.json: "${row.key}" is not a completed demo request`,
      );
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
            `service-requests.json: "${row.key}" delivered fewer litres; use CASH for its fuel`,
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
  for (const topUp of SEED_TOP_UPS) {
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
    seedServiceRequests(manager, pricing, cancellationFee),
  );

  // Day 5: a THIRD transaction, for the same reason: EarningsService reads
  // the commission percent through SettingsService (committed above).
  await dataSource.transaction((manager) =>
    seedPaymentsAndReviews(
      manager,
      app.get(WalletService),
      app.get(EarningsService),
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
