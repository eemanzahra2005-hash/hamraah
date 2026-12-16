// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getErrorMessage } from '../../api/errors'
import { requestsApi } from '../../api/requestsApi'
import { logout, sessionExpired } from '../auth/authSlice'

// Starter slice for the customer's service requests ("bookings").
// Day 7: the list for the dashboard. Quote, booking and live status follow.

// GET /api/requests/my?page=&limit= -> { data, meta }
export const fetchMyBookings = createAsyncThunk(
  'bookings/fetchMine',
  async (params = { page: 1, limit: 5 }, { rejectWithValue }) => {
    try {
      return await requestsApi.mine(params)
    } catch (error) {
      return rejectWithValue(getErrorMessage(error))
    }
  },
)

const initialState = {
  items: [],
  meta: { total: 0, page: 1, limit: 5, totalPages: 0 },
  status: 'idle', // 'idle' | 'loading' | 'succeeded' | 'failed'
  error: null,
}

const bookingsSlice = createSlice({
  name: 'bookings',
  initialState,
  reducers: {},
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
        state.status = 'failed'
        state.error = action.payload
      })
      // Forget the previous user's data when someone logs out
      .addCase(logout.fulfilled, () => initialState)
      .addCase(sessionExpired, () => initialState)
  },
})

export default bookingsSlice.reducer

export const selectBookings = (state) => state.bookings
