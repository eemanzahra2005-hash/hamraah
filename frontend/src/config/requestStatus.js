// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// The request life cycle, as the backend's state machine has it
// (backend/src/requests/request-state-machine.ts). One table, used by the
// timeline, the badges, the filters and the cancel button.

// The happy path, in order (CANCELLED can end it early)
export const STATUS_FLOW = ['REQUESTED', 'SEARCHING', 'ACCEPTED', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED']

// Not finished yet: the backend allows only ONE of these per customer
export const ACTIVE_STATUSES = STATUS_FLOW.slice(0, 6)

// The customer may cancel up to ARRIVED (IN_PROGRESS = the work has started)
export const CANCELLABLE_STATUSES = ['REQUESTED', 'SEARCHING', 'ACCEPTED', 'ON_THE_WAY', 'ARRIVED']

// From ACCEPTED on, a provider is already on the way: cancelling costs a fee
export const FEE_STATUSES = ['ACCEPTED', 'ON_THE_WAY', 'ARRIVED']

export const isActiveStatus = (status) => ACTIVE_STATUSES.includes(status)

// Day 9: a provider is assigned and the job runs: the live map is shown
// (the backend's JOB_STATUSES; GET /requests/:id/route answers only then)
export const TRACKING_STATUSES = ['ACCEPTED', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS']

// Day 9: the provider is DRIVING to the customer: a route line, an ETA and
// the "nearby" banner make sense (at ARRIVED / IN_PROGRESS they are there)
export const DRIVING_STATUSES = ['ACCEPTED', 'ON_THE_WAY']

// What each step means for the customer (timeline text)
export const STATUS_INFO = {
  REQUESTED: { label: 'Requested', icon: 'bi-send-fill', text: 'Your request was received.' },
  SEARCHING: {
    label: 'Finding a provider',
    icon: 'bi-broadcast',
    text: 'Offering your job to the best provider nearby.',
  },
  ACCEPTED: { label: 'Accepted', icon: 'bi-hand-thumbs-up-fill', text: 'A provider accepted your job.' },
  ON_THE_WAY: { label: 'On the way', icon: 'bi-scooter', text: 'The provider is coming to you.' },
  ARRIVED: { label: 'Arrived', icon: 'bi-geo-alt-fill', text: 'Tell the provider your 4-digit OTP.' },
  IN_PROGRESS: { label: 'Work in progress', icon: 'bi-tools', text: 'The provider is fixing the problem.' },
  COMPLETED: {
    label: 'Completed',
    icon: 'bi-check-circle-fill',
    text: 'All done. Pay, rate and download the invoice.',
  },
  CANCELLED: { label: 'Cancelled', icon: 'bi-x-circle-fill', text: 'This request was cancelled.' },
}

// Options for the status filter of "My requests"
export const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'SEARCHING', label: 'Searching' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'ON_THE_WAY', label: 'On the way' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
]
