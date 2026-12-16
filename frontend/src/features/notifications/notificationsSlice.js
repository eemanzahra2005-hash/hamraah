// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getErrorMessage } from '../../api/errors'
import { notificationsApi } from '../../api/notificationsApi'
import { logout, sessionExpired } from '../auth/authSlice'

// The bell in the topbar. Two ways in:
//   1. GET /api/notifications/me (on load, and as a polling fallback)
//   2. the "notification:new" Socket.io event -> notificationReceived
// The unread COUNT comes from the server (it counts all pages, not only the
// 10 rows we show), and is adjusted locally when a row is read.

const PAGE = { page: 1, limit: 10 }

export const fetchNotifications = createAsyncThunk('notifications/fetch', async (_, { rejectWithValue }) => {
  try {
    return await notificationsApi.mine(PAGE)
  } catch (error) {
    return rejectWithValue(getErrorMessage(error))
  }
})

// PATCH /api/notifications/:id/read -> returns the id
export const markNotificationRead = createAsyncThunk('notifications/markRead', async (id, { rejectWithValue }) => {
  try {
    await notificationsApi.markRead(id)
    return id
  } catch (error) {
    return rejectWithValue(getErrorMessage(error))
  }
})

// PATCH /api/notifications/me/read-all
export const markAllNotificationsRead = createAsyncThunk('notifications/markAll', async (_, { rejectWithValue }) => {
  try {
    await notificationsApi.markAllRead()
    return true
  } catch (error) {
    return rejectWithValue(getErrorMessage(error))
  }
})

const initialState = {
  items: [], // [{ id, type, title, body, data, read, readAt, createdAt }]
  unreadCount: 0,
  status: 'idle',
  error: null,
}

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    // A live "notification:new" event: newest on top, count + 1.
    // The same row can arrive twice (socket + a poll), so skip duplicates.
    notificationReceived(state, action) {
      const notification = action.payload
      if (state.items.some((item) => item.id === notification.id)) return
      state.items.unshift(notification)
      state.items = state.items.slice(0, PAGE.limit)
      if (!notification.read) state.unreadCount += 1
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        if (state.status === 'idle') state.status = 'loading'
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.error = null
        state.items = action.payload.data
        state.unreadCount = action.payload.unreadCount
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        const item = state.items.find((row) => row.id === action.payload)
        if (item && !item.read) {
          item.read = true
          state.unreadCount = Math.max(0, state.unreadCount - 1)
        }
      })
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        state.items.forEach((item) => {
          item.read = true
        })
        state.unreadCount = 0
      })
      .addCase(logout.fulfilled, () => initialState)
      .addCase(sessionExpired, () => initialState)
  },
})

export const { notificationReceived } = notificationsSlice.actions
export default notificationsSlice.reducer

export const selectNotifications = (state) => state.notifications
