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
  PROVIDER: [
    { to: '/provider', label: 'Overview', icon: 'bi-grid-1x2-fill', end: true },
    { label: 'Job offers', icon: 'bi-broadcast', soon: true },
    { label: 'Active job', icon: 'bi-signpost-split', soon: true },
    { label: 'Earnings', icon: 'bi-cash-stack', soon: true },
    { label: 'Reviews & badges', icon: 'bi-star-fill', soon: true },
    { label: 'Documents', icon: 'bi-file-earmark-text', soon: true },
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
