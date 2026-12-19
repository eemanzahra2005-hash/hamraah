// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  DEFAULT_CORS_ORIGIN,
  isValidOrigin,
  parseCorsOrigins,
} from './cors-origins';

// Day 13: CORS_ORIGINS from .env -> the list given to CORS and Socket.io
describe('parseCorsOrigins', () => {
  it('uses the Vite dev server when CORS_ORIGINS is missing or empty', () => {
    expect(parseCorsOrigins(undefined)).toEqual([DEFAULT_CORS_ORIGIN]);
    expect(parseCorsOrigins('')).toEqual([DEFAULT_CORS_ORIGIN]);
    expect(parseCorsOrigins(' , ')).toEqual([DEFAULT_CORS_ORIGIN]);
  });

  it('splits on commas, trims spaces and trailing slashes, drops duplicates', () => {
    expect(
      parseCorsOrigins(
        ' http://localhost:5173 , https://hamraah.app/,http://localhost:5173',
      ),
    ).toEqual(['http://localhost:5173', 'https://hamraah.app']);
  });
});

describe('isValidOrigin', () => {
  it('accepts scheme://host[:port]', () => {
    expect(isValidOrigin('http://localhost:5173')).toBe(true);
    expect(isValidOrigin('https://hamraah.app')).toBe(true);
  });

  it('refuses a path, another scheme or text that is not a URL', () => {
    expect(isValidOrigin('https://hamraah.app/app')).toBe(false);
    expect(isValidOrigin('ftp://hamraah.app')).toBe(false);
    expect(isValidOrigin('localhost:5173')).toBe(false);
    expect(isValidOrigin('*')).toBe(false);
  });
});
