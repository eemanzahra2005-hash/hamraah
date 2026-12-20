// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

const body = (res) => res.data

// Backend: PartnersController, PartnerRequestsController (Day 4) and
// EarningsController (Day 5). Day 11: the partner portal.
// UI round "professional tables": the list functions take a third argument,
// `options`, spread into the axios config: { silent: true } makes a live
// refresh (socket event, poll) skip the top progress bar (api/axios.js).
export const partnersApi = {
  // GET /api/partners?type=PETROL_PUMP|WORKSHOP (public)
  // -> approved businesses: [{ id, businessName, type, area, address, lat, lng, phone }]
  // Used by provider registration: a fuel rider must pick an approved petrol pump.
  listApproved: (type) => api.get('/partners', { params: type ? { type } : {} }).then(body),

  // Day 11: GET /api/partners/me (ANY status) -> { id, businessName, type, area, address,
  //   lat, lng, phone, services: [{ code, name }], verificationStatus, rejectionReason,
  //   documentUrl, verifiedAt }
  me: (signal) => api.get('/partners/me', { signal }).then(body),

  // PATCH /api/partners/me { businessName?, area?, address?, lat?, lng?, businessPhone?,
  //   services? } (any status; "type" cannot change: 400)
  update: (changes) => api.patch('/partners/me', changes).then(body),

  // POST /api/partners/me/documents (multipart "document": JPG/PNG/WEBP/PDF, max 3 MB)
  // A REJECTED business goes back to PENDING (it applies again).
  uploadDocument: (file, onProgress) => {
    const form = new FormData()
    form.append('document', file)
    return api
      .post('/partners/me/documents', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60_000,
        onUploadProgress: (event) => {
          if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100))
        },
      })
      .then(body)
  },

  // ---------- Approved businesses only (403 before approval) ----------

  // GET /api/partners/me/providers -> [{ id, vehicleType, verificationStatus, isOnline,
  //   currentLat, currentLng, ratingAvg, ratingCount, createdAt, user: { id, name, phone },
  //   services: [{ code, name }] }]
  providers: (signal) => api.get('/partners/me/providers', { signal }).then(body),

  // PATCH /api/partners/me/providers/:id/remove -> { message, providerId }
  removeProvider: (id) => api.patch(`/partners/me/providers/${id}/remove`).then(body),

  // GET /api/partners/me/requests?status=&service=&from=&to=&search=&page=&limit=
  // -> { data: [...summaries], meta } (Day 11: service and dates added)
  requests: (params = {}, signal, options = {}) =>
    api.get('/partners/me/requests', { params, signal, ...options }).then(body),

  // GET /api/partners/me/earnings?period=today|week|month -> { totals: { jobs, fuelSales,
  //   serviceAmount, commissionAmount, providersEarnings }, providers: [...],
  //   daily: [{ date, jobs, fuelSales, commissionAmount, providersEarnings }] (Day 11) }
  earnings: (period = 'today', signal) => api.get('/partners/me/earnings', { params: { period }, signal }).then(body),
}
