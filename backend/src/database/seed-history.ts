// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// UI round "3D charts": the HISTORY part of `npm run seed:demo`.
// The charts need jobs on many days: the admin's "Requests per day" (last 7
// days), the service mix and top providers (last 30 days) and the earnings
// charts of providers and partners. service-requests.json and showcase.json
// put their 18 jobs on only a few days, so this adds about 75 more from a
// small PLAN (data/history.json):
//   days: how many jobs were completed / cancelled / left open on each of the
//         last 30 days (a different total on every day of the last week)
//   rotations: services, providers per service, places, times, reviews ...
// buildHistory() (history-plan.ts, pure) turns the plan into ServiceRequestRow
// objects - the same shape as the rows in the other JSON files - with a FIXED
// rotation (no Math.random), so every run gives the same jobs, and the share token
// "history-<key>" makes a second run a no-op. Then the SAME code as every
// other demo job prices them (the real pricing strategy), writes their status
// history, payments, earnings and reviews (seedServiceRequests /
// seedPaymentsAndReviews in seed.ts).
import type { INestApplicationContext } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { SettingKey, VehicleType } from '../common/enums';
import { EarningsService } from '../payments/earnings.service';
import { WalletService } from '../payments/wallet.service';
import { PRICING_STRATEGY } from '../pricing/pricing.constants';
import type { PricingStrategy } from '../pricing/pricing-strategy.interface';
import { SettingsService } from '../settings/settings.service';
import { VehicleSpec } from '../vehicles/entities/vehicle-spec.entity';
import {
  buildHistory,
  HISTORY_TOKEN_PREFIX,
  HistoryCustomer,
  HistoryPlan,
} from './history-plan';
import {
  DEMO_PASSWORD,
  DemoUserRow,
  LoginRow,
  readJson,
  seedPaymentsAndReviews,
  seedServiceRequests,
  seedUserRows,
  VehicleSpecRow,
} from './seed';

// A demo user -> who can book, with the vehicle's type and fuel from the
// vehicle catalogue
function toCustomer(
  user: DemoUserRow,
  catalogue: VehicleSpecRow[],
): HistoryCustomer {
  const spec = catalogue.find(
    (row) =>
      row.make === user.vehicle?.make && row.model === user.vehicle.model,
  );
  if (!user.vehicle || !spec) {
    throw new Error(`${user.email}: vehicle not in vehicle-catalogue.json`);
  }
  return {
    email: user.email,
    plateNumber: user.vehicle.plateNumber,
    bike: spec.type === VehicleType.BIKE,
    fuelType: spec.fuelType,
  };
}

export async function seedHistory(app: INestApplicationContext) {
  const plan = readJson<HistoryPlan>('history.json');
  const catalogue = readJson<VehicleSpecRow[]>('vehicle-catalogue.json');
  const dataSource = app.get(DataSource);
  const logins: LoginRow[] = [];

  // 1. The customers whose search is still open (same code as the others)
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await dataSource.transaction(async (manager) => {
    const specs = new Map(
      (await manager.find(VehicleSpec)).map((spec) => [
        `${spec.make} ${spec.model}`,
        spec,
      ]),
    );
    await seedUserRows(manager, plan.waitingCustomers, 'history.json', {
      passwordHash,
      specs,
      logins,
    });
  });

  // 2. Every demo customer with a vehicle books in turn
  const customers = [
    ...readJson<DemoUserRow[]>('demo-users.json'),
    ...readJson<{ customers: DemoUserRow[] }>('showcase.json').customers,
  ]
    .filter((user) => user.vehicle)
    .map((user) => toCustomer(user, catalogue));
  const waiting = plan.waitingCustomers.map((user) =>
    toCustomer(user, catalogue),
  );
  const rows = buildHistory(plan, customers, waiting);

  // 3. The jobs, then their payments, earnings and reviews
  const pricing = app.get<PricingStrategy>(PRICING_STRATEGY);
  const cancellationFee = await app
    .get(SettingsService)
    .getNumber(SettingKey.CANCELLATION_FEE);
  await dataSource.transaction((manager) =>
    seedServiceRequests(
      manager,
      pricing,
      cancellationFee,
      rows,
      HISTORY_TOKEN_PREFIX,
    ),
  );
  await dataSource.transaction((manager) =>
    seedPaymentsAndReviews(
      manager,
      app.get(WalletService),
      app.get(EarningsService),
      rows,
      HISTORY_TOKEN_PREFIX,
      [],
    ),
  );
  return { logins, jobs: rows.length };
}
