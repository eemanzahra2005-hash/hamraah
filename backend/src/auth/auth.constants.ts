// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createHash } from 'node:crypto';

// Token lifetimes in seconds.
// Access token: short (15 min), so a stolen token stops working quickly.
// Refresh token: long (7 days), used only to get a new access token.
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

// bcrypt cost factor: 2^10 rounds. Slow on purpose, so guessing passwords is slow too.
export const BCRYPT_ROUNDS = 10;

// One message for "no such email" AND "wrong password", so an attacker
// cannot use the login form to find out which emails are registered.
export const INVALID_LOGIN_MESSAGE = 'Invalid email or password';
export const ACCOUNT_DISABLED_MESSAGE =
  'Your account has been deactivated. Please contact Hamraah support.';

// SHA-256 fingerprint of a refresh token, which is then hashed with bcrypt.
// Why: bcrypt only reads the first 72 bytes of its input, and every JWT
// starts with the same header, so two different tokens of the same user
// would look identical to bcrypt. The 64-character SHA-256 hex string
// fits inside 72 bytes and changes completely if one character changes.
export function fingerprint(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
