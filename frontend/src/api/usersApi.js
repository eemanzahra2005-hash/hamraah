// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: UsersController and EmergencyContactsController (Day 2)
export const usersApi = {
  // GET /api/users/me -> my profile
  me: (signal) => api.get('/users/me', { signal }).then((res) => res.data),

  // PATCH /api/users/me { name?, phone?, city? } (email and role cannot change: 400)
  updateMe: (body) => api.patch('/users/me', body).then((res) => res.data),

  // PATCH /api/users/me/password { oldPassword, newPassword }
  // The backend also clears the refresh token (other devices log out).
  changePassword: (body) => api.patch('/users/me/password', body).then((res) => res.data),
}

export const contactsApi = {
  // GET /api/users/me/emergency-contacts -> [{ id, name, phone, relation }]
  list: (signal) => api.get('/users/me/emergency-contacts', { signal }).then((res) => res.data),

  // POST { name, phone, relation } (at most 3; not my own number, no duplicates)
  create: (body) => api.post('/users/me/emergency-contacts', body).then((res) => res.data),

  // PATCH /api/users/me/emergency-contacts/:id
  update: (id, body) => api.patch(`/users/me/emergency-contacts/${id}`, body).then((res) => res.data),

  // DELETE /api/users/me/emergency-contacts/:id
  remove: (id) => api.delete(`/users/me/emergency-contacts/${id}`).then((res) => res.data),
}
