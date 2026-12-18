// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: AdminController and the other ADMIN-only controllers (RolesGuard
// answers 403 to anyone else). Every function returns the response body.
// Day 11: the whole admin portal goes through this file.
const body = (res) => res.data

export const adminApi = {
  // GET /api/admin/stats -> { usersByRole, totalUsers, pendingApprovals: { partners,
  //   providers, total }, providersOnline, flaggedProviders, fuelReceipts, revenue }
  stats: (signal) => api.get('/admin/stats', { signal }).then(body),

  // Day 11: GET /api/admin/dashboard -> { requests: { active, searching,
  //   noProviderAvailable, inJob, byStatus, completedToday, cancelledToday },
  //   openSos, revenueToday, last7Days: [{ date, total, completed, cancelled }],
  //   serviceMix: [{ code, name, count }], topProviders: [{ id, name, completedJobs, ratingAvg }] }
  dashboard: (signal) => api.get('/admin/dashboard', { signal }).then(body),

  // ---------- Approvals (Day 3) ----------

  // GET /api/admin/partners?status=&page=&limit= -> { data, meta }
  partners: (params = {}, signal) => api.get('/admin/partners', { params, signal }).then(body),
  // GET /api/admin/providers?status=&service=&flagged=&page=&limit= -> { data, meta }
  providers: (params = {}, signal) => api.get('/admin/providers', { params, signal }).then(body),
  // PATCH /api/admin/partners/:id/verify { status: APPROVED | REJECTED, reason? }
  verifyPartner: (id, decision) => api.patch(`/admin/partners/${id}/verify`, decision).then(body),
  // PATCH /api/admin/providers/:id/verify (400 = a fuel rider whose pump is not approved)
  verifyProvider: (id, decision) => api.patch(`/admin/providers/${id}/verify`, decision).then(body),

  // ---------- Users (Day 2) ----------

  // GET /api/users?role=&search=&page=&limit= (limit at most 100)
  users: (params = {}, signal) => api.get('/users', { params, signal }).then(body),
  // PATCH /api/users/:id/status { isActive } (blocking also logs the user out)
  setUserStatus: (id, isActive) => api.patch(`/users/${id}/status`, { isActive }).then(body),

  // ---------- Requests (Day 4, Day 11) ----------

  // GET /api/admin/requests?status=&service=&from=&to=&receipt=&search=&page=&limit=
  requests: (params = {}, signal) => api.get('/admin/requests', { params, signal }).then(body),
  // GET /api/admin/requests/:id -> the request + history + offers
  request: (id, signal) => api.get(`/admin/requests/${id}`, { signal }).then(body),
  // Day 11: GET /api/admin/requests/live -> open requests with map points
  liveRequests: (signal) => api.get('/admin/requests/live', { signal }).then(body),
  // Day 11: POST /api/admin/requests/:id/cancel { reason } (no fee for the customer)
  cancelRequest: (id, reason) => api.post(`/admin/requests/${id}/cancel`, { reason }).then(body),
  // Day 5: PATCH /api/admin/requests/:id/receipt-check { status: MATCH | MISMATCH, note,
  //   litresRead?, amountRead? } (only an UNREADABLE receipt; 409 otherwise)
  reviewReceipt: (id, decision) => api.patch(`/admin/requests/${id}/receipt-check`, decision).then(body),

  // ---------- Pricing & settings (Day 11) ----------

  // GET /api/admin/settings -> [{ key, value, description, updatedAt, rule: { label, unit, min, max, integer, group } }]
  settings: (signal) => api.get('/admin/settings', { signal }).then(body),
  // PATCH /api/admin/settings { values: [{ key, value }] } (all or nothing)
  updateSettings: (values) => api.patch('/admin/settings', { values }).then(body),
  // GET /api/admin/service-types -> [{ code, name, baseFee, perKmRate, isActive }]
  serviceTypes: (signal) => api.get('/admin/service-types', { signal }).then(body),
  // PATCH /api/admin/service-types/:code { baseFee?, perKmRate? }
  updateServiceType: (code, prices) => api.patch(`/admin/service-types/${code}`, prices).then(body),

  // ---------- SOS (Day 6) ----------

  // GET /api/admin/sos?status=OPEN|RESOLVED&page=&limit= (OPEN first)
  sos: (params = {}, signal) => api.get('/admin/sos', { params, signal }).then(body),
  // PATCH /api/admin/sos/:id/resolve { note? } (409 = already resolved)
  resolveSos: (id, note) => api.patch(`/admin/sos/${id}/resolve`, note ? { note } : {}).then(body),

  // ---------- Reviews (Day 11) ----------

  // GET /api/admin/reviews?rating=&flagged=&page=&limit=
  reviews: (params = {}, signal) => api.get('/admin/reviews', { params, signal }).then(body),
}
