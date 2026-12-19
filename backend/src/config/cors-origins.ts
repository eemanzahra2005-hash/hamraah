// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 13: which websites may call this API from a browser (CORS).
// Before Day 13 this was one fixed constant; now it comes from .env, so the
// same code works on a laptop (Vite on :5173) and on a real server.

// The Vite dev server: used when CORS_ORIGINS is missing or empty
export const DEFAULT_CORS_ORIGIN = 'http://localhost:5173';

// CORS_ORIGINS="http://localhost:5173, https://hamraah.app/"
//   -> ['http://localhost:5173', 'https://hamraah.app']
// A browser sends its Origin header WITHOUT a trailing slash, so a slash
// typed in .env is removed (otherwise the origin would never match).
export function parseCorsOrigins(value: string | undefined): string[] {
  const origins = (value ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);
  return origins.length > 0 ? [...new Set(origins)] : [DEFAULT_CORS_ORIGIN];
}

// An origin is exactly scheme://host[:port]: no path, no query.
// new URL() parses it; if its .origin is the same text, nothing else was in it.
export function isValidOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.origin === origin
    );
  } catch {
    return false; // not a URL at all
  }
}
