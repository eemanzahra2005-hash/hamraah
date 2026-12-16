// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// npm run db:create
// Creates the hamraah_db database if it does not exist yet.
// We cannot connect to hamraah_db before it exists, so we connect to the
// default "postgres" database first and run CREATE DATABASE from there.
// Day 6: the function is exported, so the e2e test creates its own
// hamraah_test database the same way.
import { DataSource } from 'typeorm';

// true = created now, false = it was already there.
// The connection settings come from process.env (filled from backend/.env).
export async function createDatabaseIfMissing(dbName: string) {
  // A database name cannot be sent as a $1 parameter, so only allow safe characters
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(
      `Invalid database name "${dbName}" (letters, numbers and _ only)`,
    );
  }

  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: 'postgres',
  });
  await dataSource.initialize();

  try {
    // pg_database is PostgreSQL's own list of databases
    const rows: unknown[] = await dataSource.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName],
    );
    if (rows.length > 0) return false;
    await dataSource.query(`CREATE DATABASE "${dbName}"`);
    return true;
  } finally {
    await dataSource.destroy();
  }
}

async function main() {
  // Load backend/.env into process.env (built into Node.js, no extra package needed)
  process.loadEnvFile();
  const dbName = process.env.DB_NAME ?? 'hamraah_db';
  const created = await createDatabaseIfMissing(dbName);
  console.log(
    created
      ? `Database "${dbName}" created.`
      : `Database "${dbName}" already exists - nothing to do.`,
  );
}

// Only when started from the command line, not when another file imports it
if (require.main === module) {
  main().catch((error: Error) => {
    console.error(`Could not create the database: ${error.message}`);
    process.exitCode = 1;
  });
}
