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
  PartnerType,
  ProviderVehicleType,
  Role,
  ServiceCode,
  Transmission,
  VehicleType,
  VerificationStatus,
} from '../common/enums';
import { EmergencyContact } from '../emergency-contacts/entities/emergency-contact.entity';
import { Partner } from '../partners/entities/partner.entity';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ServiceType } from '../service-types/entities/service-type.entity';
import { Setting } from '../settings/entities/setting.entity';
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

// ---------- Run ----------

async function seed() {
  // Start Nest WITHOUT the HTTP server. We reuse the same .env, entities and
  // database connection as the API, and synchronize creates the tables on a first run.
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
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
      const partners = await seedPartners(manager, passwordHash, admin, logins);
      await seedProviders(
        manager,
        passwordHash,
        serviceTypes,
        partners,
        admin,
        logins,
      );
    });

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

seed().catch((error: Error) => {
  console.error(`Seed failed: ${error.message}`);
  process.exitCode = 1;
});
