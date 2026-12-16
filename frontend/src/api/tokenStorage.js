// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Where the two JWTs are kept between page reloads.
//
// accessToken  (15 min)  -> sent with every API call: "Authorization: Bearer ..."
// refreshToken (7 days)  -> only sent to POST /auth/refresh to get a new pair
//
// Viva note: localStorage is simple and survives a refresh, but any script on
// the page can read it, so the app must never render untrusted HTML
// (React escapes text by default, and we never use dangerouslySetInnerHTML).
// A stricter design would keep the refresh token in an httpOnly cookie.

const ACCESS_KEY = 'hamraah.accessToken'
const REFRESH_KEY = 'hamraah.refreshToken'

export const tokenStorage = {
  getAccessToken: () => localStorage.getItem(ACCESS_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_KEY),

  // Called after login, register and every refresh (the backend rotates the
  // refresh token, so BOTH must be replaced every time)
  save({ accessToken, refreshToken }) {
    localStorage.setItem(ACCESS_KEY, accessToken)
    localStorage.setItem(REFRESH_KEY, refreshToken)
  },

  clear() {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },

  hasSession: () => Boolean(localStorage.getItem(REFRESH_KEY)),
}
