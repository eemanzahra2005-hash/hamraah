// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 6: the e2e tests must never use (and empty) the demo database
import { databaseNameFor } from './database-name';

describe('databaseNameFor', () => {
  it('uses DB_NAME normally', () => {
    expect(databaseNameFor({ DB_NAME: 'hamraah_db' })).toBe('hamraah_db');
    expect(
      databaseNameFor({ NODE_ENV: 'production', DB_NAME: 'hamraah_db' }),
    ).toBe('hamraah_db');
  });

  it('uses DB_NAME_TEST (default hamraah_test) under Jest', () => {
    expect(
      databaseNameFor({
        NODE_ENV: 'test',
        DB_NAME: 'hamraah_db',
        DB_NAME_TEST: 'my_tests',
      }),
    ).toBe('my_tests');
    expect(databaseNameFor({ NODE_ENV: 'test', DB_NAME: 'hamraah_db' })).toBe(
      'hamraah_test',
    );
  });

  it('refuses a test database with the same name as the real one', () => {
    expect(() =>
      databaseNameFor({
        NODE_ENV: 'test',
        DB_NAME: 'hamraah_db',
        DB_NAME_TEST: 'hamraah_db',
      }),
    ).toThrow('DB_NAME_TEST must be different from DB_NAME');
  });

  it('stops when DB_NAME is missing', () => {
    expect(() => databaseNameFor({})).toThrow('DB_NAME is missing');
  });
});
