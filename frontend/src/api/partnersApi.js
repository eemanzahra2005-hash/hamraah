// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: PartnersController
export const partnersApi = {
  // GET /api/partners?type=PETROL_PUMP|WORKSHOP (public)
  // -> approved businesses: [{ id, businessName, type, area, address, lat, lng, phone }]
  // Used by provider registration: a fuel rider must pick an approved petrol pump.
  listApproved: (type) => api.get('/partners', { params: type ? { type } : {} }).then((res) => res.data),
}
