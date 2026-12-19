// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { configureStore } from '@reduxjs/toolkit'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import authReducer from '../features/auth/authSlice'
import { ProtectedRoute } from './ProtectedRoute'
import { RoleRoute } from './RoleRoute'

// Day 13: the two route guards (the frontend twins of the backend's
// JwtAuthGuard and RolesGuard). The app's real route shape, with tiny
// pages that just print their name, in a MemoryRouter (a router that keeps
// the URL in memory instead of the address bar).

// The login page also shows where the guard wanted to send the user back to
function LoginStub() {
  const location = useLocation()
  return <h1>Login page (from {location.state?.from ?? 'nowhere'})</h1>
}

function renderAt(path, auth) {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: { user: null, role: null, status: 'idle', error: null, sessionChecked: true, notice: null, ...auth },
    },
  })
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<LoginStub />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<RoleRoute allow={['CUSTOMER']} />}>
              <Route path="/customer" element={<h1>Customer dashboard</h1>} />
            </Route>
            <Route element={<RoleRoute allow={['ADMIN']} />}>
              <Route path="/admin" element={<h1>Admin dashboard</h1>} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  )
}

const asRole = (role) => ({ user: { id: 'u1', name: 'Test', role }, role })

describe('ProtectedRoute', () => {
  it('while saved tokens are checked: a skeleton, not a jump to /login', () => {
    renderAt('/customer', { sessionChecked: false })
    expect(screen.getByRole('status')).toHaveTextContent('Checking your session')
    expect(screen.queryByText(/Login page/)).not.toBeInTheDocument()
  })

  it('not logged in: sent to /login, remembering the page the user wanted', () => {
    renderAt('/customer', {})
    expect(screen.getByRole('heading')).toHaveTextContent('Login page (from /customer)')
  })

  it('logged in with the right role: the page is shown', () => {
    renderAt('/customer', asRole('CUSTOMER'))
    expect(screen.getByRole('heading')).toHaveTextContent('Customer dashboard')
  })
})

describe('RoleRoute', () => {
  it('a customer who types /admin is sent back to their own dashboard', () => {
    renderAt('/admin', asRole('CUSTOMER'))
    expect(screen.getByRole('heading')).toHaveTextContent('Customer dashboard')
    expect(screen.queryByText('Admin dashboard')).not.toBeInTheDocument()
  })

  it('an admin may open /admin', () => {
    renderAt('/admin', asRole('ADMIN'))
    expect(screen.getByRole('heading')).toHaveTextContent('Admin dashboard')
  })
})
