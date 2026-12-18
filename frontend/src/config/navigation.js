// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Sidebar links per role. `soon: true` = the page is planned (the backend
// route already exists) but its screen is built on a later day, so the link
// is shown disabled with a "Soon" label instead of leading to a 404.

export const NAVIGATION = {
  CUSTOMER: [
    { to: '/customer', label: 'Overview', icon: 'bi-grid-1x2-fill', end: true },
    // Day 8: the customer portal is live
    { to: '/customer/book', label: 'Book a service', icon: 'bi-lightning-charge-fill' },
    // Day 12: photo of the dashboard -> which warning lights, how urgent
    { to: '/customer/warning-lights', label: 'Warning lights', icon: 'bi-exclamation-octagon-fill' },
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
  // Day 11: the partner portal (petrol pump / workshop owner). Responsive,
  // so it also gets the phone tab bar.
  PARTNER: [
    { to: '/partner', label: 'Overview', icon: 'bi-grid-1x2-fill', end: true, bottom: 'Home' },
    { to: '/partner/providers', label: 'My providers', icon: 'bi-people-fill', bottom: 'Team' },
    { to: '/partner/jobs', label: 'Jobs', icon: 'bi-signpost-split', bottom: 'Jobs' },
    { to: '/partner/earnings', label: 'Earnings', icon: 'bi-cash-stack', bottom: 'Earnings' },
    { to: '/partner/profile', label: 'Business profile', icon: 'bi-shop', bottom: 'Business' },
    { to: '/partner/account', label: 'Account & password', icon: 'bi-shield-lock' },
    { to: '/partner/onboarding', label: 'Onboarding', icon: 'bi-ui-checks', hidden: true },
  ],
  // Day 11: the admin portal (desktop-first; the sidebar becomes a drawer on phones)
  ADMIN: [
    { to: '/admin', label: 'Overview', icon: 'bi-speedometer2', end: true },
    { to: '/admin/approvals', label: 'Approvals', icon: 'bi-patch-check-fill' },
    { to: '/admin/requests', label: 'Requests', icon: 'bi-clock-history' },
    { to: '/admin/users', label: 'Users', icon: 'bi-people-fill' },
    { to: '/admin/sos', label: 'SOS centre', icon: 'bi-sign-stop-fill' },
    { to: '/admin/receipts', label: 'Fuel receipts', icon: 'bi-receipt' },
    { to: '/admin/pricing', label: 'Pricing & settings', icon: 'bi-sliders' },
    { to: '/admin/reviews', label: 'Reviews', icon: 'bi-star-fill' },
    { to: '/admin/leaderboard', label: 'Leaderboard', icon: 'bi-trophy-fill' },
    { to: '/admin/account', label: 'Account & password', icon: 'bi-shield-lock' },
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
