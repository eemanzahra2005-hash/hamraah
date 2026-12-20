// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: RequestsController (backend/src/requests/requests.controller.ts)
// and InvoicesController. Every function returns the response body.
// UI round "professional tables": the list functions take a third argument,
// `options`, spread into the axios config: { silent: true } makes a live
// refresh (socket event, poll) skip the top progress bar (api/axios.js).
export const requestsApi = {
  // POST /api/requests/quote { vehicleId, serviceCode, details, lat, lng }
  // -> { service, vehicle, details, quotedAt, radiusKm, providers: [{ providerId,
  //    name, vehicleType, ratingAvg, ratingCount, distanceKm, etaMinutes,
  //    routeSource, partner, pump?, price: { breakdown, total } }], message }
  // Nothing is saved: it only answers "how much, and who can come?"
  quote: (body, signal) => api.post('/requests/quote', body, { signal }).then((res) => res.data),

  // POST /api/requests = the quote body + { address, preferredProviderId? }
  // -> 201 the full request (status SEARCHING, otp.code, shareToken, trackUrl)
  create: (body) => api.post('/requests', body).then((res) => res.data),

  // GET /api/requests/my?status=&search=&page=&limit=
  // -> { data: [...summaries], meta: { total, page, limit, totalPages } }
  mine: (params = {}, signal, options = {}) =>
    api.get('/requests/my', { params, signal, ...options }).then((res) => res.data),

  // GET /api/requests/:id -> the full request as the customer sees it
  // (otp, shareToken, provider, priceBreakdown, dispatch, receiptCheck...)
  get: (id, signal, options = {}) => api.get(`/requests/${id}`, { signal, ...options }).then((res) => res.data),

  // GET /api/requests/:id/history -> [{ status, note, at, changedBy }]
  history: (id, signal, options = {}) =>
    api.get(`/requests/${id}/history`, { signal, ...options }).then((res) => res.data),

  // POST /api/requests/:id/cancel { reason } (3-300 characters, required)
  cancel: (id, reason) => api.post(`/requests/${id}/cancel`, { reason }).then((res) => res.data),

  // POST /api/requests/:id/retry: search again after "no provider available"
  retry: (id) => api.post(`/requests/${id}/retry`).then((res) => res.data),

  // POST /api/requests/:id/review { rating: 1-5, comment? } (once, after paying)
  review: (id, body) => api.post(`/requests/${id}/review`, body).then((res) => res.data),

  // GET /api/requests/:id/invoice -> the PDF as a Blob (binary, not JSON),
  // so the page can turn it into a download link
  invoice: (id) => api.get(`/requests/${id}/invoice`, { responseType: 'blob' }).then((res) => res.data),

  // GET /api/track/:shareToken (public, no login): what family members see
  // Day 9: + provider.location.heading/at, distanceKm, nearby, completedAt
  track: (shareToken, signal) => api.get(`/track/${shareToken}`, { signal }).then((res) => res.data),

  // ---------- Day 9: live tracking ----------

  // GET /api/requests/:id/route -> { status, customer: {lat,lng},
  //   provider: {lat,lng,heading,at}, path: [[lat,lng],...], distanceKm,
  //   etaMinutes, nearby, pathIndex, source: 'osrm'|'haversine' }
  // 409 = nothing to track (no provider yet, trip ended, no location yet)
  route: (id, signal) => api.get(`/requests/${id}/route`, { signal }).then((res) => res.data),

  // GET /api/track/:shareToken/route: the same, public, without the request id
  trackRoute: (shareToken, signal) => api.get(`/track/${shareToken}/route`, { signal }).then((res) => res.data),

  // Demo simulation (backend DemoSimulationService):
  // GET -> { demoMode, allowed, running, step, steps, intervalMs }
  simulation: (id, signal) => api.get(`/requests/${id}/demo/simulate`, { signal }).then((res) => res.data),
  // POST { autoStatus? } -> { running, steps, expectedSeconds, message }
  startSimulation: (id, body = {}) => api.post(`/requests/${id}/demo/simulate`, body).then((res) => res.data),
  // DELETE -> { running: false, stopped }
  stopSimulation: (id) => api.delete(`/requests/${id}/demo/simulate`).then((res) => res.data),

  // ---------- Day 10: the PROVIDER side of a request ----------

  // GET /api/requests/offers/mine -> [{ offerId, requestId, expiresAt, secondsLeft,
  //   distanceKm, etaMinutes, service: { code, name }, details, address, city,
  //   lat, lng, vehicle, customerFirstName, priceEstimate, priceBreakdown,
  //   earning: { grossAmount, fuelAmount, serviceAmount, commissionPercent,
  //   commissionAmount, providerAmount } }]
  offers: (signal) => api.get('/requests/offers/mine', { signal }).then((res) => res.data),

  // POST /api/requests/:id/accept -> the request (ACCEPTED). 409 = somebody
  // else was faster, the customer cancelled, or the 45 s ran out
  accept: (id) => api.post(`/requests/${id}/accept`).then((res) => res.data),

  // POST /api/requests/:id/reject { reason? } -> it goes to the next provider
  reject: (id, reason) => api.post(`/requests/${id}/reject`, reason ? { reason } : {}).then((res) => res.data),

  // PATCH /api/requests/:id/status { status, litresDelivered? }
  // Only the NEXT step: ON_THE_WAY -> ARRIVED -> IN_PROGRESS (after the OTP) -> COMPLETED
  updateStatus: (id, body) => api.patch(`/requests/${id}/status`, body).then((res) => res.data),

  // POST /api/requests/:id/verify-otp { otp: '4821' }
  // 400 = wrong ("3 tries left"), 423 = locked after 5 wrong tries
  verifyOtp: (id, otp) => api.post(`/requests/${id}/verify-otp`, { otp }).then((res) => res.data),

  // Day 9 route, used by the provider portal on Day 10:
  // PATCH /api/requests/:id/location { lat, lng, heading? } during the job
  // -> the "provider:location" event with the distance and ETA left
  sendLocation: (id, point) => api.patch(`/requests/${id}/location`, point).then((res) => res.data),

  // Day 9 (Day 8 leftover): POST /api/requests/:id/fuel-receipt, field
  // "receipt" (JPG/PNG/WEBP, max 5 MB) -> { message, receiptCheck: { status:
  // MATCH | MISMATCH | UNREADABLE, litresRead, amountRead, ... } }
  // The instance sends JSON by default, which would turn FormData into JSON:
  // naming multipart here keeps it a file upload (the browser adds the
  // boundary itself). OCR can take a few seconds, hence the longer timeout.
  uploadReceipt: (id, file) => {
    const form = new FormData()
    form.append('receipt', file)
    return api
      .post(`/requests/${id}/fuel-receipt`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60_000,
      })
      .then((res) => res.data)
  },
}
