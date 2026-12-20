// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Day 10: the provider portal. Backend: ProvidersController, the Day 10
// ProviderWorkController (jobs + stats), EarningsController,
// LeaderboardController and ReviewsController. Every function returns the
// response body.
// UI round "professional tables": the list functions take a third argument,
// `options`, spread into the axios config: { silent: true } makes a live
// refresh (socket event, poll) skip the top progress bar (api/axios.js).
export const providerApi = {
  // GET /api/providers/me -> my profile: { id, verificationStatus, rejectionReason,
  //   services: [{ code, name }], vehicleType, vehicleNumber, vehicleModel,
  //   cnicNumber, documents: { CNIC_FRONT?, CNIC_BACK?, LICENCE?, PHOTO? },
  //   documentUrl, partner, isOnline, currentLat, currentLng, ratingAvg, ratingCount }
  // Works while PENDING or REJECTED too (the status screen needs it).
  me: (signal) => api.get('/providers/me', { signal }).then((res) => res.data),

  // PATCH /api/providers/me { services?, vehicleType?, vehicleNumber?, vehicleModel? }
  update: (body) => api.patch('/providers/me', body).then((res) => res.data),

  // POST /api/providers/me/documents?type=CNIC_FRONT|CNIC_BACK|LICENCE|PHOTO
  // multipart field "document" (JPG/PNG/WEBP/PDF, max 3 MB; PHOTO: images only)
  // -> my profile with documents[type] set. A REJECTED provider goes back to PENDING.
  // onProgress(percent) is fed by axios' onUploadProgress, for the progress bar.
  uploadDocument: (type, file, onProgress) => {
    const form = new FormData()
    form.append('document', file)
    return api
      .post('/providers/me/documents', form, {
        params: { type },
        // multipart, not the instance's JSON default (the browser adds the boundary)
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60_000, // a 3 MB photo on a slow phone connection
        onUploadProgress: (event) => {
          if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100))
        },
      })
      .then((res) => res.data)
  },

  // PATCH /api/providers/me/availability { isOnline } (approved only)
  // -> { isOnline, message }; 409 = going offline during a job
  setAvailability: (isOnline) => api.patch('/providers/me/availability', { isOnline }).then((res) => res.data),

  // PATCH /api/providers/me/location { lat, lng } (approved + online)
  // -> { isOnline, currentLat, currentLng, activeRequestId }
  updateLocation: (point) => api.patch('/providers/me/location', point).then((res) => res.data),

  // Day 10: GET /api/providers/me/stats -> { isOnline, ratingAvg, ratingCount,
  //   today: { completedJobs }, offers: { total, accepted, rejected, expired,
  //   open, acceptanceRate }, activeJob: { id, status, service, address, etaMinutes } | null }
  stats: (signal) => api.get('/providers/me/stats', { signal }).then((res) => res.data),

  // Day 10: GET /api/providers/me/jobs?status=&search=&page=&limit=
  // -> { data: [...summaries], meta: { total, page, limit, totalPages } }
  jobs: (params = {}, signal, options = {}) =>
    api.get('/providers/me/jobs', { params, signal, ...options }).then((res) => res.data),

  // GET /api/providers/me/earnings?period=today|week|month
  // -> { totals: { jobs, serviceAmount, commissionAmount, netEarnings, fuelCollected },
  //   byService, jobs: [...], daily: [{ date, jobs, netEarnings }] (Day 10),
  //   allTime: { jobs, netEarnings } (Day 10) }
  earnings: (period = 'today', signal) =>
    api.get('/providers/me/earnings', { params: { period }, signal }).then((res) => res.data),

  // GET /api/providers/me/badges -> { badges, thisWeek: { rank, outOf, score,
  //   completedJobs, parts } | null, allBadges: [{ badge, holder, value, rule }] }
  badges: (signal) => api.get('/providers/me/badges', { signal }).then((res) => res.data),

  // GET /api/providers/:id/reviews?page=&limit= (public)
  // -> { provider: { ratingAvg, ratingCount }, data: [{ id, rating, comment,
  //   customerName (first name only), service, createdAt }], meta }
  reviews: (providerId, params = {}, signal) =>
    api.get(`/providers/${providerId}/reviews`, { params, signal }).then((res) => res.data),
}
