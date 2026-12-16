// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Day 6: the end-to-end tests get their OWN database. They delete and
// re-create all its tables on every run, so they must never touch
// hamraah_db (the demo data).
export const DEFAULT_TEST_DB_NAME = 'hamraah_test';

interface DbEnv {
  NODE_ENV?: string;
  DB_NAME?: string;
  DB_NAME_TEST?: string;
}

// Jest sets NODE_ENV=test, so under Jest the app uses DB_NAME_TEST
// (default hamraah_test); everywhere else it uses DB_NAME.
export function databaseNameFor(env: DbEnv): string {
  if (env.NODE_ENV === 'test') {
    const name = env.DB_NAME_TEST?.trim() || DEFAULT_TEST_DB_NAME;
    // Safety net: a copy-paste mistake in .env must not wipe the demo data
    if (name === env.DB_NAME) {
      throw new Error(
        'DB_NAME_TEST must be different from DB_NAME: the e2e tests delete all of its data',
      );
    }
    return name;
  }
  if (!env.DB_NAME) throw new Error('DB_NAME is missing in .env');
  return env.DB_NAME;
}
