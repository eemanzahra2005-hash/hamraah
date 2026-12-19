// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { configureStore } from '@reduxjs/toolkit'
import { describe, expect, it, vi } from 'vitest'
import { authApi } from '../../api/authApi'
import { tokenStorage } from '../../api/tokenStorage'
import authReducer, {
  clearAuthError,
  fetchMe,
  login,
  logout,
  selectIsAuthenticated,
  selectRole,
  sessionExpired,
  userUpdated,
} from './authSlice'

// Day 13: the auth slice. A reducer is a PURE function (state + action ->
// new state), so most tests just call it; no browser and no server needed.
// The thunk tests replace the API module with fakes (vi.mock), so no
// request leaves the test.
vi.mock('../../api/authApi', () => ({
  authApi: { login: vi.fn(), logout: vi.fn(), me: vi.fn() },
}))

const customer = { id: 'u1', name: 'Ayesha Khan', role: 'CUSTOMER' }
const session = { user: customer, accessToken: 'access.jwt', refreshToken: 'refresh.jwt' }
// The state before any action (undefined state = the reducer's initialState)
const start = () => authReducer(undefined, { type: '@@init' })
// A real store with only this slice: thunks run through dispatch
const makeStore = () => configureStore({ reducer: { auth: authReducer } })

describe('authSlice reducer', () => {
  it('starts logged out; nothing to check when no tokens are saved', () => {
    expect(start()).toMatchObject({ user: null, role: null, status: 'idle', error: null, sessionChecked: true })
  })

  it('login.pending: loading, and the old error and notice disappear', () => {
    const before = { ...start(), error: { message: 'old' }, notice: 'Your session has ended.' }
    const state = authReducer(before, login.pending('req1', {}))
    expect(state).toMatchObject({ status: 'loading', error: null, notice: null })
  })

  it('login.fulfilled: keeps the user and the role', () => {
    const state = authReducer(start(), login.fulfilled(customer, 'req1', {}))
    expect(state).toMatchObject({ status: 'succeeded', user: customer, role: 'CUSTOMER' })
    expect(selectIsAuthenticated({ auth: state })).toBe(true)
    expect(selectRole({ auth: state })).toBe('CUSTOMER')
  })

  it('login.rejected: the error from the API is kept for the form, then cleared', () => {
    const error = { message: 'Invalid email or password', fieldErrors: {}, status: 401 }
    const failed = authReducer(start(), login.rejected(null, 'req1', {}, error))
    expect(failed).toMatchObject({ status: 'failed', error, user: null })
    expect(authReducer(failed, clearAuthError()).error).toBeNull()
  })

  it('sessionExpired: logged out with a notice for the login page', () => {
    const loggedIn = authReducer(start(), login.fulfilled(customer, 'req1', {}))
    const state = authReducer(loggedIn, sessionExpired())
    expect(state).toMatchObject({ user: null, role: null, sessionChecked: true })
    expect(state.notice).toMatch(/session has ended/i)
  })

  it('userUpdated: the profile page changes the name, the role stays', () => {
    const loggedIn = authReducer(start(), login.fulfilled(customer, 'req1', {}))
    const state = authReducer(loggedIn, userUpdated({ name: 'Ayesha K.' }))
    expect(state.user).toMatchObject({ id: 'u1', name: 'Ayesha K.', role: 'CUSTOMER' })
  })

  it('fetchMe.rejected on page load is not an error: simply logged out', () => {
    const state = authReducer({ ...start(), sessionChecked: false }, fetchMe.rejected(null, 'req1'))
    expect(state).toMatchObject({ user: null, status: 'idle', error: null, sessionChecked: true })
  })
})

describe('authSlice thunks (fake API)', () => {
  it('login: saves BOTH tokens and puts the user in the store', async () => {
    authApi.login.mockResolvedValue(session)
    const store = makeStore()
    await store.dispatch(login({ email: 'ayesha@hamraah.pk', password: 'Demo@123' }))

    expect(authApi.login).toHaveBeenCalledWith({ email: 'ayesha@hamraah.pk', password: 'Demo@123' })
    expect(tokenStorage.getAccessToken()).toBe('access.jwt')
    expect(tokenStorage.getRefreshToken()).toBe('refresh.jwt')
    expect(store.getState().auth).toMatchObject({ status: 'succeeded', role: 'CUSTOMER' })
  })

  it('login with a wrong password: the backend message reaches the form, no tokens', async () => {
    authApi.login.mockRejectedValue({
      response: { status: 401, data: { statusCode: 401, message: 'Invalid email or password' } },
    })
    const store = makeStore()
    await store.dispatch(login({ email: 'ayesha@hamraah.pk', password: 'wrong' }))

    expect(store.getState().auth.error).toMatchObject({ message: 'Invalid email or password', status: 401 })
    expect(tokenStorage.hasSession()).toBe(false)
  })

  it('logout: tokens are removed even when the server cannot be reached', async () => {
    tokenStorage.save(session)
    authApi.logout.mockRejectedValue(new Error('Network Error'))
    const store = makeStore()
    await store.dispatch(logout())

    expect(tokenStorage.hasSession()).toBe(false)
    expect(store.getState().auth).toMatchObject({ user: null, sessionChecked: true })
  })
})
