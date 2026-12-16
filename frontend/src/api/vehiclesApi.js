// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: VehicleSpecsController (public) and VehiclesController (CUSTOMER only)
export const vehiclesApi = {
  // GET /api/vehicle-specs?type=CAR|BIKE -> the car and bike catalogue
  specs: (type) => api.get('/vehicle-specs', { params: type ? { type } : {} }).then((res) => res.data),

  // GET /api/vehicles/my -> my vehicles, each with its catalogue spec
  mine: () => api.get('/vehicles/my').then((res) => res.data),

  // POST /api/vehicles { specId, year, plateNumber, colour }
  create: (body) => api.post('/vehicles', body).then((res) => res.data),

  // PATCH /api/vehicles/:id (any of the create fields)
  update: (id, body) => api.patch(`/vehicles/${id}`, body).then((res) => res.data),

  // DELETE /api/vehicles/:id
  remove: (id) => api.delete(`/vehicles/${id}`).then((res) => res.data),
}
