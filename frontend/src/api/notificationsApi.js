// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import api from './axios'

// Backend: NotificationsController (Day 5). Also the POLLING fallback when
// the Socket.io connection is down: everything is saved in the database too.
export const notificationsApi = {
  // GET /api/notifications/me?unread=&page=&limit=
  // -> { data: [{ id, type, title, body, data, read, readAt, createdAt }], meta, unreadCount }
  mine: (params = { page: 1, limit: 10 }, signal) =>
    api.get('/notifications/me', { params, signal }).then((res) => res.data),

  // PATCH /api/notifications/:id/read
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((res) => res.data),

  // PATCH /api/notifications/me/read-all
  markAllRead: () => api.patch('/notifications/me/read-all').then((res) => res.data),
}
