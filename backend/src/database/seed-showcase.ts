// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 14: the "showcase" part of `npm run seed:demo`.
// `npm run seed` gives every portal a little data; for the viva the app
// should look busy. This adds, from data/showcase.json (read with Node fs):
//   - 5 more customers with a vehicle and an emergency contact
//   - 10 more jobs, so there is one in EVERY status: SEARCHING (nobody
//     accepted), ACCEPTED, ON_THE_WAY (on the live map), ARRIVED,
//     IN_PROGRESS, CANCELLED and COMPLETED, with payments, earnings,
//     reviews (leaderboard) and fuel receipts (MATCH, MISMATCH, UNREADABLE)
//   - SOS alerts (1 open, 2 resolved) and warning-light scans
//   - the notifications those events would have sent
// Every step reuses the real code: seedServiceRequests / seedPaymentsAndReviews
// (pricing strategy, WalletService, EarningsService), compareReceipt(), and
// WarningLightsService.scan() itself. It is safe to run again: jobs are found
// by their share token "demo-<key>", other rows by a fixed id (demoId()).
import type { INestApplicationContext } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { DataSource, EntityManager, In } from 'typeorm';
import { RuleBasedIntentProvider } from '../ai/rule-based-intent.provider';
import {
  NotificationType,
  RequestStatus,
  Role,
  SettingKey,
  SosStatus,
} from '../common/enums';
import { Notification } from '../notifications/entities/notification.entity';
import { EarningsService } from '../payments/earnings.service';
import { WalletService } from '../payments/wallet.service';
import { PRICING_STRATEGY } from '../pricing/pricing.constants';
import type { PricingStrategy } from '../pricing/pricing-strategy.interface';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { SettingsService } from '../settings/settings.service';
import { SosAlert } from '../sos/entities/sos-alert.entity';
import { googleMapsUrl } from '../sos/sos-messages';
import { User } from '../users/entities/user.entity';
import { VehicleSpec } from '../vehicles/entities/vehicle-spec.entity';
import { WarningScan } from '../warning-lights/entities/warning-scan.entity';
import type {
  MlPrediction,
  MlService,
} from '../warning-lights/ml-service.interface';
import { WarningLightCatalogue } from '../warning-lights/warning-light-catalogue';
import { WarningLightsService } from '../warning-lights/warning-lights.service';
import {
  DEMO_PASSWORD,
  DemoUserRow,
  LoginRow,
  readJson,
  seedPaymentsAndReviews,
  seedServiceRequests,
  seedUserRows,
  ServiceRequestRow,
  summary,
} from './seed';
import { demoId, DemoMoment, momentToDate } from './seed-rules';

// ---------- Shape of data/showcase.json ----------
interface SosRow extends DemoMoment {
  key: string;
  customer: string; // email
  request?: string; // share token of the job, e.g. "demo-zainab-..."
  lat: number;
  lng: number;
  message: string;
  resolvedAfterMinutes?: number; // missing = still OPEN
  resolutionNote?: string;
}
interface ScanRow extends DemoMoment {
  key: string;
  customer: string; // email
  photo: string; // only a note: which photo the model looked at
  prediction: MlPrediction; // the model's real answer, recorded once
}
interface Showcase {
  customers: DemoUserRow[];
  requests: ServiceRequestRow[];
  sosAlerts: SosRow[];
  warningScans: ScanRow[];
}

export const SHOWCASE_TOKEN_PREFIX = 'demo';
const RUNNING: RequestStatus[] = [
  RequestStatus.ACCEPTED,
  RequestStatus.ON_THE_WAY,
  RequestStatus.ARRIVED,
  RequestStatus.IN_PROGRESS,
];

const count = (label: string, created: boolean) => {
  summary[label] ??= { created: 0, existing: 0, repaired: 0 };
  summary[label][created ? 'created' : 'existing']++;
};
const shortId = (id: string) => id.slice(0, 8).toUpperCase();

export async function seedShowcase(app: INestApplicationContext) {
  const data = readJson<Showcase>('showcase.json');
  const dataSource = app.get(DataSource);
  const logins: LoginRow[] = [];

  // 1. Customers (same code as demo-users.json)
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await dataSource.transaction(async (manager) => {
    const specs = new Map(
      (await manager.find(VehicleSpec)).map((spec) => [
        `${spec.make} ${spec.model}`,
        spec,
      ]),
    );
    await seedUserRows(manager, data.customers, 'showcase.json', {
      passwordHash,
      specs,
      logins,
    });
  });

  // 2. Jobs, priced by the real pricing strategy (after step 1 is committed)
  const pricing = app.get<PricingStrategy>(PRICING_STRATEGY);
  const cancellationFee = await app
    .get(SettingsService)
    .getNumber(SettingKey.CANCELLATION_FEE);
  await dataSource.transaction(async (manager) => {
    await seedServiceRequests(
      manager,
      pricing,
      cancellationFee,
      data.requests,
      SHOWCASE_TOKEN_PREFIX,
    );
    await keepBusyProvidersOnline(manager, data.requests);
  });

  // 3. Payments, earnings and reviews (no wallet top-ups: nobody pays by wallet)
  await dataSource.transaction((manager) =>
    seedPaymentsAndReviews(
      manager,
      app.get(WalletService),
      app.get(EarningsService),
      data.requests,
      SHOWCASE_TOKEN_PREFIX,
      [],
    ),
  );

  // 4. SOS alerts, scans and notifications
  await dataSource.transaction(async (manager) => {
    await seedSosAlerts(manager, data.sosAlerts);
    await seedWarningScans(manager, app, data.warningScans);
    await seedNotifications(manager, data);
  });
  return { logins };
}

// A provider in the middle of a job is online (offers only reach online
// providers). providers.json has some of them offline, so fix that here.
async function keepBusyProvidersOnline(
  manager: EntityManager,
  rows: ServiceRequestRow[],
) {
  const emails = rows
    .filter((row) => RUNNING.includes(row.status) && row.provider)
    .map((row) => row.provider!);
  const providers = await manager.find(ProviderProfile, {
    where: { user: { email: In(emails) }, isOnline: false },
  });
  for (const provider of providers) {
    await manager.update(ProviderProfile, provider.id, { isOnline: true });
    summary['Providers'] ??= { created: 0, existing: 0, repaired: 0 };
    summary['Providers'].repaired++;
  }
}

// ---------- SOS ----------

async function seedSosAlerts(manager: EntityManager, rows: SosRow[]) {
  const admin = await manager.findOneByOrFail(User, { role: Role.ADMIN });
  for (const row of rows) {
    const id = demoId(row.key);
    if (await manager.existsBy(SosAlert, { id })) {
      count('SOS alerts', false);
      continue;
    }
    const customer = await manager.findOneByOrFail(User, {
      email: row.customer,
    });
    const request = row.request
      ? await manager.findOneByOrFail(ServiceRequest, {
          shareToken: row.request,
        })
      : null;
    const createdAt = momentToDate(row);
    const resolved = row.resolvedAfterMinutes !== undefined;
    const resolvedAt = resolved
      ? new Date(createdAt.getTime() + row.resolvedAfterMinutes! * 60_000)
      : null;
    await manager.insert(SosAlert, {
      id,
      userId: customer.id,
      requestId: request?.id ?? null,
      lat: row.lat,
      lng: row.lng,
      message: row.message,
      status: resolved ? SosStatus.RESOLVED : SosStatus.OPEN,
      resolvedAt,
      resolvedById: resolved ? admin.id : null,
      resolutionNote: row.resolutionNote ?? null,
      createdAt,
      updatedAt: resolvedAt ?? createdAt,
    });
    count('SOS alerts', true);
  }
}

// ---------- Warning-light scans ----------

// Each scan goes through the REAL WarningLightsService.scan(): only the ML
// service is replaced by a stand-in that gives back the model's recorded
// answer (constructor injection makes that easy), and the explanation comes
// from the offline rules. So the digits are dropped, the lights matched and
// the service suggested exactly as in a live scan.
async function seedWarningScans(
  manager: EntityManager,
  app: INestApplicationContext,
  rows: ScanRow[],
) {
  for (const row of rows) {
    const id = demoId(row.key);
    if (await manager.existsBy(WarningScan, { id })) {
      count('Warning scans', false);
      continue;
    }
    const recorded: MlService = {
      health: () => Promise.reject(new Error('not used by the seed')),
      predict: () =>
        Promise.resolve({ status: 'OK', prediction: row.prediction }),
    };
    const service = new WarningLightsService(
      recorded,
      new RuleBasedIntentProvider(),
      app.get(WarningLightCatalogue),
      manager.getRepository(WarningScan),
    );
    const customer = await manager.findOneByOrFail(User, {
      email: row.customer,
    });
    const photo = {
      buffer: Buffer.alloc(0),
      mimetype: 'image/jpeg',
    } as Express.Multer.File;
    const result = await service.scan(customer, photo);
    // Give it its fixed id and the date from the JSON
    await manager.update(
      WarningScan,
      { id: result.id },
      { id, createdAt: momentToDate(row) },
    );
    count('Warning scans', true);
  }
}

// ---------- Notifications ----------

interface DemoNotification {
  key: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  at: Date;
  read: boolean;
}

// The messages the live app would have sent for these events, with the
// same titles as LiveUpdatesService / FuelReceiptsService. Running jobs and
// open alerts are unread; older ones are read.
async function seedNotifications(manager: EntityManager, data: Showcase) {
  const admins = await manager.findBy(User, { role: Role.ADMIN });
  const notes: DemoNotification[] = [];

  for (const row of data.requests) {
    const request = await manager.findOneOrFail(ServiceRequest, {
      where: { shareToken: `${SHOWCASE_TOKEN_PREFIX}-${row.key}` },
      relations: { provider: { user: true }, partner: { owner: true } },
    });
    const name = request.provider?.user.name ?? 'Your provider';
    const running = RUNNING.includes(request.status);
    const latest: Partial<Record<RequestStatus, [string, string]>> = {
      [RequestStatus.SEARCHING]: [
        'No provider available',
        'No other provider is available nearby right now. Search again or cancel.',
      ],
      [RequestStatus.ACCEPTED]: [
        `${name} accepted your request`,
        `ETA ${request.etaMinutes} min.`,
      ],
      [RequestStatus.ON_THE_WAY]: [
        `${name} is on the way`,
        'Follow them live.',
      ],
      [RequestStatus.ARRIVED]: [
        `${name} has arrived`,
        'Tell them your 4-digit OTP code to start the work.',
      ],
      [RequestStatus.IN_PROGRESS]: [
        'Work has started',
        `${name} is working on it.`,
      ],
      [RequestStatus.COMPLETED]: [
        'Job completed',
        `Final price PKR ${request.finalPrice}. Please pay and rate ${name}.`,
      ],
    };
    const message = latest[request.status];
    if (message) {
      notes.push({
        key: `status:${row.key}`,
        userId: request.customerId,
        type: NotificationType.REQUEST_STATUS,
        title: message[0],
        body: message[1],
        data: { requestId: request.id, status: request.status },
        at: request.updatedAt,
        read: !running && request.status !== RequestStatus.SEARCHING,
      });
    }

    // Fuel receipt checks: the admins (and the pump, for a mismatch)
    const check = request.receiptCheck;
    if (check && check.status !== 'MATCH') {
      const mismatch = check.status === 'MISMATCH';
      const title = mismatch
        ? `Fuel receipt mismatch: request ${shortId(request.id)}`
        : `Fuel receipt needs a manual check: request ${shortId(request.id)}`;
      const receivers = admins.map((admin) => admin.id);
      if (mismatch && request.partner) receivers.push(request.partner.owner.id);
      for (const userId of receivers) {
        notes.push({
          key: `receipt:${row.key}:${userId}`,
          userId,
          type: mismatch
            ? NotificationType.RECEIPT_MISMATCH
            : NotificationType.RECEIPT_UNREADABLE,
          title,
          body: `${check.notes.join('. ')}.`,
          data: { requestId: request.id, status: check.status },
          at: new Date(check.checkedAt),
          read: false,
        });
      }
    }
  }

  for (const row of data.sosAlerts) {
    const sos = await manager.findOneOrFail(SosAlert, {
      where: { id: demoId(row.key) },
      relations: { user: true, request: { partner: { owner: true } } },
    });
    const body = `${sos.message} Location: ${googleMapsUrl(sos.lat, sos.lng)}`;
    const data = { sosId: sos.id, requestId: sos.requestId };
    const open = sos.status === SosStatus.OPEN;
    for (const admin of admins) {
      notes.push({
        key: `sos:${row.key}:${admin.id}`,
        userId: admin.id,
        type: NotificationType.SOS,
        title: `SOS from ${sos.user.name}`,
        body,
        data,
        at: sos.createdAt,
        read: !open,
      });
    }
    const partnerOwner = sos.request?.partner?.owner;
    if (partnerOwner) {
      notes.push({
        key: `sos:${row.key}:${partnerOwner.id}`,
        userId: partnerOwner.id,
        type: NotificationType.SOS,
        title: `SOS on one of your jobs: ${sos.user.name}`,
        body,
        data,
        at: sos.createdAt,
        read: !open,
      });
    }
    if (!open) {
      notes.push({
        key: `sos-handled:${row.key}`,
        userId: sos.userId,
        type: NotificationType.SOS,
        title: 'Your SOS was handled',
        body: sos.resolutionNote ?? 'Hamraah support has dealt with your SOS.',
        data,
        at: sos.resolvedAt ?? sos.createdAt,
        read: true,
      });
    }
  }

  for (const note of notes) {
    const id = demoId(`notification:${note.key}`);
    if (await manager.existsBy(Notification, { id })) {
      count('Notifications', false);
      continue;
    }
    // save() (not insert()): its typing accepts the JSONB "data" object
    await manager.save(
      manager.create(Notification, {
        id,
        userId: note.userId,
        type: note.type,
        title: note.title,
        body: note.body,
        data: note.data,
        readAt: note.read ? note.at : null,
        createdAt: note.at,
        updatedAt: note.at,
      }),
    );
    count('Notifications', true);
  }
}
