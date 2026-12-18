// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 11: small lookups shared by the admin pages (constants only, so the
// page files export nothing but their component: React fast refresh).

// Provider vehicle (backend VehicleType) -> Bootstrap icon on the maps
export const VEHICLE_ICON = {
  BIKE: 'bi-scooter',
  CAR: 'bi-car-front-fill',
  PICKUP: 'bi-truck-flatbed',
  TOW_TRUCK: 'bi-truck',
}

// Fuel receipt check (backend ReceiptCheckStatus): label + Bootstrap tone
export const RECEIPT_BADGE = {
  MATCH: { label: 'Match', tone: 'success', icon: 'bi-check-circle-fill' },
  MISMATCH: { label: 'Mismatch', tone: 'danger', icon: 'bi-exclamation-octagon-fill' },
  UNREADABLE: { label: 'Unreadable', tone: 'warning', icon: 'bi-question-circle-fill' },
}
