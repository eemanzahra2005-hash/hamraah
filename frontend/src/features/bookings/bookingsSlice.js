// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getErrorMessage } from '../../api/errors'
import { requestsApi } from '../../api/requestsApi'
import { isActiveStatus } from '../../config/requestStatus'
import { logout, sessionExpired } from '../auth/authSlice'

// The customer's service requests ("bookings"), app-wide.
//   list    -> "My requests" and the dashboard's recent list
//   active  -> the one unfinished request (the backend allows only one)
//   current -> the request open on /customer/requests/:id
// Socket.io events update all three through bookingStatusReceived.

const toRejectValue = (error) => ({
  message: getErrorMessage(error),
  status: error?.response?.status ?? null,
})

// GET /api/requests/my?status=&search=&page=&limit= -> { data, meta }
export const fetchMyBookings = createAsyncThunk(
  'bookings/fetchMine',
  async (params = { page: 1, limit: 5 }, { rejectWithValue, signal }) => {
    try {
      return await requestsApi.mine(params, signal)
    } catch (error) {
      return rejectWithValue(getErrorMessage(error))
    }
  },
)

// The newest request is the active one, if it is not finished
// (newest first + at most one active = it can only be the first row).
// Its full view is loaded for the provider name and the ETA.
export const fetchActiveBooking = createAsyncThunk('bookings/fetchActive', async (_, { rejectWithValue }) => {
  try {
    const { data } = await requestsApi.mine({ page: 1, limit: 1 })
    const latest = data[0]
    if (!latest || !isActiveStatus(latest.status)) return null
    return await requestsApi.get(latest.id)
  } catch (error) {
    return rejectWithValue(getErrorMessage(error))
  }
})

// GET /api/requests/:id -> the full request (OTP, provider, price...)
// The thunk's signal cancels the HTTP call when the page calls .abort()
// (the user opened another request before this one arrived).
export const fetchBooking = createAsyncThunk('bookings/fetchOne', async (id, { signal, rejectWithValue }) => {
  try {
    return await requestsApi.get(id, signal)
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
  }
})

// POST /api/requests: the last step of the booking wizard
export const createBooking = createAsyncThunk('bookings/create', async (body, { rejectWithValue }) => {
  try {
    return await requestsApi.create(body)
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
  }
})

// POST /api/requests/:id/cancel { reason } -> the cancelled request
export const cancelBooking = createAsyncThunk('bookings/cancel', async ({ id, reason }, { rejectWithValue }) => {
  try {
    return await requestsApi.cancel(id, reason)
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
  }
})

// POST /api/requests/:id/retry -> the request, searching again
export const retryBooking = createAsyncThunk('bookings/retry', async (id, { rejectWithValue }) => {
  try {
    return await requestsApi.retry(id)
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
  }
})

const initialState = {
  items: [],
  meta: { total: 0, page: 1, limit: 5, totalPages: 0 },
  status: 'idle', // 'idle' | 'loading' | 'succeeded' | 'failed'
  error: null,
  active: null, // full view of the unfinished request, or null
  activeStatus: 'idle',
  current: null, // full view of the request on the detail page
  currentStatus: 'idle',
  currentError: null, // { message, status } (404 / 403 show a friendly page)
}

// Put a fresh full view everywhere it is shown
function storeRequest(state, request) {
  if (state.current?.id === request.id) state.current = request
  if (isActiveStatus(request.status)) state.active = request
  else if (state.active?.id === request.id) state.active = null
  const row = state.items.find((item) => item.id === request.id)
  if (row) {
    row.status = request.status
    row.finalPrice = request.finalPrice
    row.priceEstimate = request.priceEstimate
  }
}

const bookingsSlice = createSlice({
  name: 'bookings',
  initialState,
  reducers: {
    // A "request:status" Socket.io event: change the status at once, so the
    // screen reacts immediately; the page then reloads the full view.
    bookingStatusReceived(state, action) {
      const { requestId, status, etaMinutes, finalPrice } = action.payload
      for (const request of [state.current, state.active]) {
        if (request?.id === requestId) {
          request.status = status
          if (etaMinutes !== undefined) request.etaMinutes = etaMinutes
          if (finalPrice !== undefined) request.finalPrice = finalPrice
        }
      }
      if (state.active?.id === requestId && !isActiveStatus(status)) state.active = null
      const row = state.items.find((item) => item.id === requestId)
      if (row) row.status = status
    },
    clearCurrentBooking(state) {
      state.current = null
      state.currentStatus = 'idle'
      state.currentError = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyBookings.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchMyBookings.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.items = action.payload.data
        state.meta = action.payload.meta
      })
      .addCase(fetchMyBookings.rejected, (state, action) => {
        // An aborted call (the filters changed) is not an error for the screen
        if (action.meta.aborted) return
        state.status = 'failed'
        state.error = action.payload ?? action.error.message
      })

      .addCase(fetchActiveBooking.pending, (state) => {
        state.activeStatus = 'loading'
      })
      .addCase(fetchActiveBooking.fulfilled, (state, action) => {
        state.activeStatus = 'succeeded'
        state.active = action.payload
      })
      .addCase(fetchActiveBooking.rejected, (state) => {
        state.activeStatus = 'failed'
      })

      .addCase(fetchBooking.pending, (state, action) => {
        // Only show the skeleton for a DIFFERENT request; a reload of the
        // same one (live update) keeps the page on screen
        if (state.current?.id !== action.meta.arg) {
          state.current = null
          state.currentStatus = 'loading'
        }
        state.currentError = null
      })
      .addCase(fetchBooking.fulfilled, (state, action) => {
        state.currentStatus = 'succeeded'
        state.current = action.payload
        storeRequest(state, action.payload)
      })
      .addCase(fetchBooking.rejected, (state, action) => {
        if (action.meta.aborted) return
        state.currentStatus = 'failed'
        state.currentError = action.payload ?? { message: action.error.message }
      })

      .addCase(createBooking.fulfilled, (state, action) => {
        state.current = action.payload
        state.currentStatus = 'succeeded'
        state.active = action.payload
      })
      .addCase(cancelBooking.fulfilled, (state, action) => storeRequest(state, action.payload))
      .addCase(retryBooking.fulfilled, (state, action) => storeRequest(state, action.payload))

      // Forget the previous user's data when someone logs out
      .addCase(logout.fulfilled, () => initialState)
      .addCase(sessionExpired, () => initialState)
  },
})

export const { bookingStatusReceived, clearCurrentBooking } = bookingsSlice.actions
export default bookingsSlice.reducer

export const selectBookings = (state) => state.bookings
export const selectActiveBooking = (state) => state.bookings.active
export const selectCurrentBooking = (state) => state.bookings.current
