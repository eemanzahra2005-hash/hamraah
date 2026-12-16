// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: AdminController (ADMIN only, RolesGuard answers 403 otherwise)
export const adminApi = {
  // GET /api/admin/stats -> { usersByRole, totalUsers, pendingApprovals: { partners,
  //   providers, total }, providersOnline, flaggedProviders, fuelReceipts, revenue }
  stats: () => api.get('/admin/stats').then((res) => res.data),
}
