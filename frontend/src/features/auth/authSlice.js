// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { authApi } from '../../api/authApi'
import { requestNewTokens } from '../../api/axios'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { tokenStorage } from '../../api/tokenStorage'

// ============================================================================
// Auth slice (Redux Toolkit): who is logged in, app-wide.
// createSlice writes the action types and action creators for us, and lets
// reducers "mutate" state safely (Immer turns it into an immutable update).
// createAsyncThunk wraps an API call and dispatches pending / fulfilled /
// rejected actions automatically, which extraReducers below listen to.
// ============================================================================

// Turns any API error into { message, fieldErrors } for the forms
const toRejectValue = (error) => ({
  message: getErrorMessage(error),
  fieldErrors: getFieldErrors(error),
  status: error?.response?.status ?? null,
})

// POST /auth/login -> save both tokens -> keep the user in Redux
export const login = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    const session = await authApi.login(credentials)
    tokenStorage.save(session)
    return session.user
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
  }
})

// The 3 sign-up forms share one thunk. The ROLE decides the endpoint; the
// backend never reads a role from the body (it would answer 400).
const REGISTER_BY_ROLE = {
  CUSTOMER: authApi.registerCustomer,
  PROVIDER: authApi.registerProvider,
  PARTNER: authApi.registerPartner,
}

export const register = createAsyncThunk('auth/register', async ({ role, body }, { rejectWithValue }) => {
  try {
    const session = await REGISTER_BY_ROLE[role](body)
    tokenStorage.save(session)
    return session.user
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
  }
})

// Swap the refresh token for a new pair (the axios interceptor does this
// automatically on a 401; this thunk does it on demand).
export const refreshSession = createAsyncThunk('auth/refresh', async (_, { rejectWithValue }) => {
  try {
    const session = await requestNewTokens()
    return session.user
  } catch (error) {
    tokenStorage.clear()
    return rejectWithValue(toRejectValue(error))
  }
})

// GET /auth/me: on page load, turn the saved tokens back into a user.
// If the access token expired, the interceptor refreshes it first.
export const fetchMe = createAsyncThunk('auth/fetchMe', async (_, { rejectWithValue }) => {
  try {
    return await authApi.me()
  } catch (error) {
    return rejectWithValue(toRejectValue(error))
  }
})

// POST /auth/logout (the refresh token stops working on the server), then
// forget the tokens. Even if the call fails (server down), the user is
// logged out locally: finally always runs.
export const logout = createAsyncThunk('auth/logout', async () => {
  try {
    await authApi.logout()
  } catch {
    // ignore: we log out locally anyway
  } finally {
    tokenStorage.clear()
  }
})

const initialState = {
  user: null, // { id, name, email, phone, role, city, isActive, createdAt, updatedAt }
  role: null, // 'CUSTOMER' | 'PROVIDER' | 'PARTNER' | 'ADMIN'
  status: 'idle', // 'idle' | 'loading' | 'succeeded' | 'failed'
  error: null, // { message, fieldErrors, status }
  // false while saved tokens are being checked on page load, so protected
  // pages wait instead of bouncing the user to /login for a split second
  sessionChecked: !tokenStorage.hasSession(),
  notice: null, // e.g. "Your session has ended" (shown on the login page)
}

function setUser(state, user) {
  state.user = user
  state.role = user?.role ?? null
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // Called by the axios interceptor (through main.jsx) when refresh fails
    sessionExpired(state) {
      setUser(state, null)
      state.status = 'idle'
      state.sessionChecked = true
      state.notice = 'Your session has ended. Please log in again.'
    },
    // Only the error: the "session ended" notice stays until the next login
    // attempt (login.pending clears it)
    clearAuthError(state) {
      state.error = null
    },
    // Day 8: the profile page saved new details (PATCH /users/me answers
    // with the updated user), so the topbar shows the new name at once
    userUpdated(state, action) {
      setUser(state, { ...state.user, ...action.payload })
    },
  },
  extraReducers: (builder) => {
    builder
      // login and register behave the same way
      .addCase(login.pending, (state) => {
        state.status = 'loading'
        state.error = null
        state.notice = null
      })
      .addCase(register.pending, (state) => {
        state.status = 'loading'
        state.error = null
        state.notice = null
      })
      .addCase(login.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.sessionChecked = true
        setUser(state, action.payload)
      })
      .addCase(register.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.sessionChecked = true
        setUser(state, action.payload)
      })
      .addCase(login.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload ?? { message: 'Login failed' }
      })
      .addCase(register.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload ?? { message: 'Registration failed' }
      })

      .addCase(refreshSession.fulfilled, (state, action) => {
        setUser(state, action.payload)
      })
      .addCase(refreshSession.rejected, (state) => {
        setUser(state, null)
      })

      .addCase(fetchMe.pending, (state) => {
        state.status = 'loading'
      })
      .addCase(fetchMe.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.sessionChecked = true
        setUser(state, action.payload)
      })
      .addCase(fetchMe.rejected, (state) => {
        // Not an error for the screen: the user simply is not logged in
        state.status = 'idle'
        state.sessionChecked = true
        setUser(state, null)
      })

      .addCase(logout.fulfilled, () => ({ ...initialState, sessionChecked: true }))
  },
})

export const { sessionExpired, clearAuthError, userUpdated } = authSlice.actions
export default authSlice.reducer

// Selectors: components read state through these, not state.auth.x directly,
// so the state shape can change in one place.
export const selectAuth = (state) => state.auth
export const selectCurrentUser = (state) => state.auth.user
export const selectRole = (state) => state.auth.role
export const selectIsAuthenticated = (state) => Boolean(state.auth.user)
