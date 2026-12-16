// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Service file for the backend's AuthController (backend/src/auth/auth.controller.ts).
// Every function returns the response body (data), so components and thunks
// never deal with axios details.
//
// Login, register and refresh all return the same "session":
// { user, accessToken, refreshToken, tokenType: 'Bearer', expiresIn: 900 }
export const authApi = {
  // POST /api/auth/login  { email, password }
  login: (credentials) => api.post('/auth/login', credentials).then((res) => res.data),

  // POST /api/auth/register  { name, email, phone, password, city } -> CUSTOMER
  registerCustomer: (body) => api.post('/auth/register', body).then((res) => res.data),

  // POST /api/auth/register/provider  RegisterDto + { services[], vehicleType, cnicNumber, partnerId? }
  // Returns the session + provider (PENDING until an admin approves)
  registerProvider: (body) => api.post('/auth/register/provider', body).then((res) => res.data),

  // POST /api/auth/register/partner  RegisterDto + { businessName, type, area, address, lat, lng, businessPhone? }
  // Returns the session + partner (PENDING until an admin approves)
  registerPartner: (body) => api.post('/auth/register/partner', body).then((res) => res.data),

  // POST /api/auth/refresh is NOT here: it is requestNewTokens() in axios.js,
  // because it must use a client without interceptors (see the queue there).

  // POST /api/auth/logout (needs the access token) -> { message }
  logout: () => api.post('/auth/logout').then((res) => res.data),

  // GET /api/auth/me -> the user who owns the access token
  me: () => api.get('/auth/me').then((res) => res.data),
}
