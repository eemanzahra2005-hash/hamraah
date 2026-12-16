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
  track: (shareToken, signal) => api.get(`/track/${shareToken}`, { signal }).then((res) => res.data),
}
