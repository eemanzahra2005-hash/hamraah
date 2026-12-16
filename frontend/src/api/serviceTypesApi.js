// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: ServiceTypesController (public, no token needed)
export const serviceTypesApi = {
  // GET /api/service-types -> [{ id, code, name, description, baseFee, perKmRate, isActive }]
  // code is FUEL | TYRE | MECHANIC | BATTERY | TOWING; fees are numbers in PKR.
  // The optional signal lets a component cancel the call when it unmounts.
  list: (signal) => api.get('/service-types', { signal }).then((res) => res.data),
}
