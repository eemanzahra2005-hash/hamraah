// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// The 4 roles of the backend (backend/src/common/enums.ts -> Role) and where
// each one lands after login. One table, used by the router, the login page
// and the sidebar, so a new role is added in one place.

export const ROLES = {
  CUSTOMER: 'CUSTOMER',
  PROVIDER: 'PROVIDER',
  PARTNER: 'PARTNER',
  ADMIN: 'ADMIN',
}

export const ROLE_INFO = {
  CUSTOMER: { home: '/customer', label: 'Customer', icon: 'bi-person-fill' },
  PROVIDER: { home: '/provider', label: 'Field Provider', icon: 'bi-tools' },
  PARTNER: { home: '/partner', label: 'Partner', icon: 'bi-shop' },
  ADMIN: { home: '/admin', label: 'Admin', icon: 'bi-shield-lock-fill' },
}

// '/admin' for an admin, '/' when the role is unknown
export const homeForRole = (role) => ROLE_INFO[role]?.home ?? '/'

// Only a page that belongs to the user's role may be opened after login,
// e.g. a customer who was sent to /login from /admin goes to /customer.
export const canOpenPath = (role, path) => Boolean(path) && path.startsWith(homeForRole(role))
