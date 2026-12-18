// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: RequestsController (backend/src/requests/requests.controller.ts)
// and InvoicesController. Every function returns the response body.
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
  mine: (params = {}, signal) => api.get('/requests/my', { params, signal }).then((res) => res.data),

  // GET /api/requests/:id -> the full request as the customer sees it
  // (otp, shareToken, provider, priceBreakdown, dispatch, receiptCheck...)
  get: (id, signal) => api.get(`/requests/${id}`, { signal }).then((res) => res.data),

  // GET /api/requests/:id/history -> [{ status, note, at, changedBy }]
  history: (id, signal) => api.get(`/requests/${id}/history`, { signal }).then((res) => res.data),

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
