// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// UI round "professional tables": the status chips of the request lists.
// value = what ?status= sends to the API; dot = the colour of the little
// dot (FilterChips: info / primary / success / danger, none = grey).
// The counts come from the API's `counts` (faceted: every filter except the
// status itself), so "Completed 12" means "12 completed with the other
// filters you set".

// Customer "My requests" and admin "Requests"
export const REQUEST_CHIPS = [
  { value: '', label: 'All' },
  { value: 'SEARCHING', label: 'Searching', dot: 'info' },
  { value: 'ACCEPTED', label: 'Accepted', dot: 'primary' },
  { value: 'ON_THE_WAY', label: 'On the way', dot: 'primary' },
  { value: 'IN_PROGRESS', label: 'In progress', dot: 'primary' },
  { value: 'COMPLETED', label: 'Completed', dot: 'success' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

// Provider "My jobs" and partner "Jobs": a job is never "searching" for the
// one who does it, but "Arrived" matters (waiting for the OTP)
export const JOB_CHIPS = [
  { value: '', label: 'All' },
  { value: 'ACCEPTED', label: 'Accepted', dot: 'primary' },
  { value: 'ON_THE_WAY', label: 'On the way', dot: 'primary' },
  { value: 'ARRIVED', label: 'Arrived', dot: 'info' },
  { value: 'IN_PROGRESS', label: 'In progress', dot: 'primary' },
  { value: 'COMPLETED', label: 'Completed', dot: 'success' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

// The backend answers 400 when from is after to: the page does not ask
export const badDateRange = ({ from, to }) => (from && to && from > to ? 'range' : null)
