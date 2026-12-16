// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { configureStore } from '@reduxjs/toolkit'
import authReducer from '../features/auth/authSlice'
import bookingsReducer from '../features/bookings/bookingsSlice'
import vehiclesReducer from '../features/vehicles/vehiclesSlice'

// The ONE Redux store of the app. configureStore (Redux Toolkit) combines the
// slice reducers, adds the thunk middleware (for createAsyncThunk) and turns
// on the Redux DevTools browser extension in development.
//
// State shape: { auth: {...}, bookings: {...}, vehicles: {...} }
export const store = configureStore({
  reducer: {
    auth: authReducer,
    bookings: bookingsReducer,
    vehicles: vehiclesReducer,
  },
})
