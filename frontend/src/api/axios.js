// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import axios from 'axios'
import { progress } from './progress'
import { tokenStorage } from './tokenStorage'

// Base URL of the NestJS API, from .env (VITE_API_URL=http://localhost:4000/api)
export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api'

// ONE configured axios instance for the whole app. Every *Api.js file uses it,
// so the base URL, the timeout and the token logic live in a single place.
const api = axios.create({
  baseURL: API_URL,
  timeout: 15_000, // fail after 15 s instead of spinning forever
  headers: { 'Content-Type': 'application/json' },
})

// A second, bare instance for POST /auth/refresh. It has NO interceptors, so a
// failing refresh can never trigger another refresh (no infinite loop).
const refreshClient = axios.create({ baseURL: API_URL, timeout: 15_000 })

// Auth routes where a 401 means "wrong password" or "bad refresh token",
// not "access token expired". We must not try to refresh on these.
const NO_REFRESH_URLS = ['/auth/login', '/auth/register', '/auth/refresh']

// What to do when the session cannot be saved (refresh failed). main.jsx
// passes a function that dispatches sessionExpired() to Redux. It is
// injected instead of imported, because importing the store here would
// create a circular import (store -> authSlice -> authApi -> axios -> store).
let onSessionExpired = () => {}
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler
}

// ---------------------------------------------------------------------------
// REQUEST interceptor: runs before every request leaves the browser.
// Adds "Authorization: Bearer <accessToken>" when we have a token.
// UI round "professional tables": a GET also starts the top progress bar
// (api/progress.js), unless the caller passed { silent: true } (a live
// refresh) or the user did nothing in the last 2 s (a background poll). axios keeps unknown config keys,
// so `silent` and `hmDone` travel with the request to the response side.
// ---------------------------------------------------------------------------
api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (config.method === 'get' && !config.silent && progress.wanted()) {
    config.hmDone = progress.start()
  }
  return config
})

// Registered BEFORE the refresh interceptor below, so it runs first: the
// bar's counter goes down for every answer, success or error (a 401 that is
// retried after a refresh starts its own count in the request interceptor)
api.interceptors.response.use(
  (response) => {
    response.config?.hmDone?.()
    return response
  },
  (error) => {
    error.config?.hmDone?.()
    return Promise.reject(error)
  },
)

// ---------------------------------------------------------------------------
// Refreshing the access token, with a QUEUE for parallel requests.
//
// A dashboard may fire 4 requests at once. If the access token has expired,
// all 4 get 401 at the same moment. Without a queue we would call
// /auth/refresh 4 times; the backend ROTATES refresh tokens, so the 2nd call
// would use an already-replaced token and log the user out.
//
// So: the first 401 starts the refresh (isRefreshing = true). Every other
// 401 that arrives meanwhile is parked in failedQueue as a Promise. When the
// refresh finishes, processQueue() resolves them all with the new token (they
// retry) or rejects them all (refresh failed -> logout).
// ---------------------------------------------------------------------------
let isRefreshing = false
let failedQueue = [] // [{ resolve, reject }]

function processQueue(error, newAccessToken) {
  failedQueue.forEach(({ resolve, reject }) => (error ? reject(error) : resolve(newAccessToken)))
  failedQueue = []
}

// Exported so the refreshSession thunk can use the same call
export async function requestNewTokens() {
  const refreshToken = tokenStorage.getRefreshToken()
  if (!refreshToken) throw new Error('No refresh token')
  // Backend: POST /api/auth/refresh { refreshToken } -> { user, accessToken, refreshToken, ... }
  const { data } = await refreshClient.post('/auth/refresh', { refreshToken })
  tokenStorage.save(data)
  return data
}

// ---------------------------------------------------------------------------
// RESPONSE interceptor: runs when a response (or an error) comes back.
// ---------------------------------------------------------------------------
api.interceptors.response.use(
  (response) => response, // 2xx: nothing to do
  async (error) => {
    const original = error.config
    const status = error.response?.status
    const isAuthUrl = NO_REFRESH_URLS.some((url) => original?.url?.startsWith(url))

    // Only handle: 401, not an auth route, not already retried, and we have a refresh token
    if (status !== 401 || !original || isAuthUrl || original._retry || !tokenStorage.getRefreshToken()) {
      return Promise.reject(error)
    }

    // A refresh is already running: wait in the queue, then retry with the new token
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject })
      }).then((newToken) => {
        original._retry = true
        original.headers.Authorization = `Bearer ${newToken}`
        return api(original)
      })
    }

    // This request starts the refresh
    original._retry = true // never refresh twice for the same request
    isRefreshing = true
    try {
      const { accessToken } = await requestNewTokens()
      processQueue(null, accessToken)
      original.headers.Authorization = `Bearer ${accessToken}`
      return api(original) // retry the request that failed
    } catch (refreshError) {
      // Refresh token expired, already used, or the user logged out elsewhere
      processQueue(refreshError, null)
      tokenStorage.clear()
      onSessionExpired()
      return Promise.reject(refreshError)
    } finally {
      isRefreshing = false
    }
  },
)

export default api
