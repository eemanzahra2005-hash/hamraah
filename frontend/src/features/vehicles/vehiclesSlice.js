// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { vehiclesApi } from '../../api/vehiclesApi'
import { logout, sessionExpired } from '../auth/authSlice'

// The customer's cars and bikes (Redux Toolkit slice).
// Day 7: the list. Day 8: add, edit and delete (full CRUD).
// The list lives in Redux (not in one page's state) because three screens
// read it: the dashboard, "My vehicles" and step 1 of the booking wizard.

// Same error shape as the auth slice, so forms can show field errors
const toRejectValue = (error) => ({
  message: getErrorMessage(error),
  fieldErrors: getFieldErrors(error),
  status: error?.response?.status ?? null,
})

// GET /api/vehicles/my -> [{ id, year, plateNumber, colour, spec: { make, model, ... } }]
export const fetchMyVehicles = createAsyncThunk('vehicles/fetchMine', async (_, { rejectWithValue }) => {
  try {
    return await vehiclesApi.mine()
  } catch (error) {
    return rejectWithValue(getErrorMessage(error))
  }
})

// POST /api/vehicles { specId, year, plateNumber, colour } -> the new vehicle
export const createVehicle = createAsyncThunk('vehicles/create', async (body, { rejectWithValue }) => {
  try {
    return await vehiclesApi.create(body)
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
  }
})

// PATCH /api/vehicles/:id (any of the same fields) -> the updated vehicle
export const updateVehicle = createAsyncThunk('vehicles/update', async ({ id, body }, { rejectWithValue }) => {
  try {
    return await vehiclesApi.update(id, body)
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
  }
})

// DELETE /api/vehicles/:id. 409 if a service request still uses the vehicle.
// Returns the id, so the reducer knows which row to remove.
export const deleteVehicle = createAsyncThunk('vehicles/delete', async (id, { rejectWithValue }) => {
  try {
    await vehiclesApi.remove(id)
    return id
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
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
      // The server's answer is the truth: put IT in the list (it has the
      // spec joined and the plate normalised, e.g. "ict 1234" -> "ICT-1234")
      .addCase(createVehicle.fulfilled, (state, action) => {
        state.items.unshift(action.payload)
      })
      .addCase(updateVehicle.fulfilled, (state, action) => {
        const index = state.items.findIndex((vehicle) => vehicle.id === action.payload.id)
        if (index !== -1) state.items[index] = action.payload
      })
      .addCase(deleteVehicle.fulfilled, (state, action) => {
        state.items = state.items.filter((vehicle) => vehicle.id !== action.payload)
      })
      .addCase(logout.fulfilled, () => initialState)
      .addCase(sessionExpired, () => initialState)
  },
})

export default vehiclesSlice.reducer

export const selectVehicles = (state) => state.vehicles
