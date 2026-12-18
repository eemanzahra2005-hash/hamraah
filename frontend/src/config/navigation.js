// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Sidebar links per role. `soon: true` = the page is planned (the backend
// route already exists) but its screen is built on a later day, so the link
// is shown disabled with a "Soon" label instead of leading to a 404.

export const NAVIGATION = {
  CUSTOMER: [
    { to: '/customer', label: 'Overview', icon: 'bi-grid-1x2-fill', end: true },
    // Day 8: the customer portal is live
    { to: '/customer/book', label: 'Book a service', icon: 'bi-lightning-charge-fill' },
    { to: '/customer/requests', label: 'My requests', icon: 'bi-clock-history' },
    { to: '/customer/vehicles', label: 'My vehicles', icon: 'bi-car-front-fill' },
    { to: '/customer/wallet', label: 'Wallet', icon: 'bi-wallet2' },
    { to: '/customer/contacts', label: 'SOS contacts', icon: 'bi-telephone-fill' },
    { to: '/customer/leaderboard', label: 'Top providers', icon: 'bi-trophy-fill' },
    { to: '/customer/profile', label: 'My profile', icon: 'bi-person-circle' },
  ],
  // Day 10: the provider portal is live. `bottom` = also in the phone tab
  // bar (BottomNav) with this short label; `hidden` = not in the sidebar
  // (reached from a button), but still gives the page its topbar title.
  PROVIDER: [
    { to: '/provider', label: 'Overview', icon: 'bi-grid-1x2-fill', end: true, bottom: 'Home' },
    { to: '/provider/jobs', label: 'My jobs', icon: 'bi-signpost-split', bottom: 'Jobs' },
    { to: '/provider/earnings', label: 'Earnings', icon: 'bi-cash-stack', bottom: 'Earnings' },
    { to: '/provider/reviews', label: 'Reviews & rank', icon: 'bi-star-fill', bottom: 'Reviews' },
    { to: '/provider/profile', label: 'My profile', icon: 'bi-person-badge', bottom: 'Profile' },
    { to: '/provider/account', label: 'Account & password', icon: 'bi-shield-lock' },
    { to: '/provider/onboarding', label: 'Onboarding', icon: 'bi-ui-checks', hidden: true },
  ],
  PARTNER: [
    { to: '/partner', label: 'Overview', icon: 'bi-grid-1x2-fill', end: true },
    { label: 'My riders', icon: 'bi-people-fill', soon: true },
    { label: 'Requests', icon: 'bi-clock-history', soon: true },
    { label: 'Earnings', icon: 'bi-cash-stack', soon: true },
    { label: 'Business profile', icon: 'bi-shop', soon: true },
  ],
  ADMIN: [
    { to: '/admin', label: 'Overview', icon: 'bi-speedometer2', end: true },
    { label: 'Approvals', icon: 'bi-patch-check-fill', soon: true },
    { label: 'Requests', icon: 'bi-clock-history', soon: true },
    { label: 'Users', icon: 'bi-people-fill', soon: true },
    { label: 'SOS alerts', icon: 'bi-sign-stop-fill', soon: true },
    { label: 'Fuel receipts', icon: 'bi-receipt', soon: true },
  ],
}

// Day 8: the topbar title of a sub-page = the label of its sidebar link
// (the longest matching path wins, so /customer/requests/:id -> "My requests").
// null on the dashboard home: the topbar greets the user there instead.
export function pageTitle(role, pathname) {
  const match = (NAVIGATION[role] ?? [])
    .filter((item) => item.to && !item.end && pathname.startsWith(item.to))
    .sort((a, b) => b.to.length - a.to.length)[0]
  return match?.label ?? null
}

// Day 10: the links of the phone tab bar (BottomNav) for a role
export const bottomNavItems = (role) => (NAVIGATION[role] ?? []).filter((item) => item.bottom && item.to)
