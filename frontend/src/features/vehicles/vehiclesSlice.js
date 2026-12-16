// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getErrorMessage } from '../../api/errors'
import { vehiclesApi } from '../../api/vehiclesApi'
import { logout, sessionExpired } from '../auth/authSlice'

// Starter slice for the customer's cars and bikes.
// Day 7: the list (dashboard count). Add / edit / delete screens follow.

// GET /api/vehicles/my -> [{ id, year, plateNumber, colour, spec: { make, model, ... } }]
export const fetchMyVehicles = createAsyncThunk('vehicles/fetchMine', async (_, { rejectWithValue }) => {
  try {
    return await vehiclesApi.mine()
  } catch (error) {
    return rejectWithValue(getErrorMessage(error))
  }
})

const initialState = {
  items: [],
  status: 'idle', // 'idle' | 'loading' | 'succeeded' | 'failed'
  error: null,
}

const vehiclesSlice = createSlice({
  name: 'vehicles',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchMyVehicles.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchMyVehicles.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.items = action.payload
      })
      .addCase(fetchMyVehicles.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload
      })
      .addCase(logout.fulfilled, () => initialState)
      .addCase(sessionExpired, () => initialState)
  },
})

export default vehiclesSlice.reducer

export const selectVehicles = (state) => state.vehicles
