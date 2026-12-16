// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Sidebar links per role. `soon: true` = the page is planned (the backend
// route already exists) but its screen is built on a later day, so the link
// is shown disabled with a "Soon" label instead of leading to a 404.

export const NAVIGATION = {
  CUSTOMER: [
    { to: '/customer', label: 'Overview', icon: 'bi-grid-1x2-fill', end: true },
    { label: 'Book a service', icon: 'bi-lightning-charge-fill', soon: true },
    { label: 'My requests', icon: 'bi-clock-history', soon: true },
    { label: 'My vehicles', icon: 'bi-car-front-fill', soon: true },
    { label: 'Wallet', icon: 'bi-wallet2', soon: true },
    { label: 'SOS contacts', icon: 'bi-telephone-fill', soon: true },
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
