// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: RequestsController. Day 7 only needs the customer's list;
// quote, booking, tracking and the provider's job steps come next.
export const requestsApi = {
  // GET /api/requests/my?status=&page=&limit=
  // -> { data: [...requests], meta: { total, page, limit, totalPages } }
  mine: (params = {}) => api.get('/requests/my', { params }).then((res) => res.data),

  // GET /api/requests/:id (customer, provider, partner or admin of that request)
  get: (id) => api.get(`/requests/${id}`).then((res) => res.data),
}
