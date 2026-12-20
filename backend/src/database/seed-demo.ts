// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 14: npm run seed:demo             the normal demo data + the showcase
//         npm run seed:demo -- --reset  EMPTY the database first, then the same
//
// "seed:demo" fills every portal for the viva (see seed-showcase.ts). Like
// "npm run seed" it is idempotent: run it as often as you like, nothing is
// duplicated. --reset is for a clean start (e.g. the morning of the viva,
// so the running jobs really started "a few minutes ago"): it drops every
// table and lets TypeORM create them again. Stop the API first.
// UI round "3D charts": it also adds the HISTORY (seed-history.ts): about 75
// jobs spread over the last 30 days, so every chart has data on every day.
// The dates count back from the moment the seed runs, so after a few days
// run it again with --reset and the last 7 days are full again.
import { NestFactory } from '@nestjs/core';
import type { INestApplicationContext } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { DEMO_PASSWORD, LoginRow, seedDemoData, summary } from './seed';
import { seedHistory } from './seed-history';
import { seedShowcase } from './seed-showcase';

// One account per role to show in the viva (all use Demo@123)
const VIVA_LOGINS = [
  {
    role: 'Admin',
    email: 'admin@hamraah.pk',
    show: 'approvals, prices, SOS, receipts, live map',
  },
  {
    role: 'Customer',
    email: 'ayesha@hamraah.pk',
    show: 'book fuel, live tracking, pay, invoice, rating, warning-light scan',
  },
  {
    role: 'Provider',
    email: 'usman@hamraah.pk',
    show: 'online switch, 45 s offer, OTP, complete, earnings',
  },
  {
    role: 'Partner',
    email: 'tariq@hamraah.pk',
    show: 'pump riders, jobs, receipt mismatch, earnings',
  },
  {
    role: 'Pending (to approve)',
    email: 'asad@hamraah.pk',
    show: 'partner application; danish@ and owais@ are pending providers',
  },
];

export async function resetDatabase(app: INestApplicationContext) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('--reset is refused when NODE_ENV=production');
  }
  const dataSource = app.get(DataSource);
  console.log(
    `--reset: emptying database "${String(dataSource.options.database)}"...`,
  );
  await dataSource.dropDatabase(); // every table, enum and index
  await dataSource.synchronize(); // the tables again, from the entities
}

async function main() {
  const reset = process.argv.includes('--reset');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    if (reset) await resetDatabase(app);
    const base = await seedDemoData(app);
    const showcase = await seedShowcase(app);
    const history = await seedHistory(app);

    console.log('\nDemo data ready. Rows created / already there / repaired:');
    console.table(summary);
    console.log(
      `(${history.jobs} of the jobs are the 30-day history for the charts)`,
    );
    const customers: LoginRow[] = [...showcase.logins, ...history.logins];
    console.log(`\nShowcase customers (password ${DEMO_PASSWORD}):`);
    console.table(customers);
    console.log(`\nViva logins - one per role (password ${DEMO_PASSWORD}):`);
    console.table(VIVA_LOGINS);
    console.log(`(${base.logins.length} more demo accounts: see npm run seed)`);
  } finally {
    await app.close();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    console.error(`seed:demo failed: ${error.message}`);
    process.exitCode = 1;
  });
}
