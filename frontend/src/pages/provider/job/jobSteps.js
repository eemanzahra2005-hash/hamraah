// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 10: the job as the RIDER sees it. The order is the backend's state
// machine (backend/src/requests/request-state-machine.ts):
// ACCEPTED -> ON_THE_WAY -> ARRIVED -> (OTP) IN_PROGRESS -> COMPLETED.
// The server only allows the NEXT step, so the page only shows that button.

// The step bar on top of the job page
export const JOB_STEPS = [
  { status: 'ACCEPTED', label: 'Accepted' },
  { status: 'ON_THE_WAY', label: 'On the way' },
  { status: 'ARRIVED', label: 'Arrived' },
  { status: 'IN_PROGRESS', label: 'Working' },
  { status: 'COMPLETED', label: 'Completed' },
]

// Hero text for each status (the customer has its own in config/requestStatus)
export const JOB_INFO = {
  ACCEPTED: {
    label: 'Job accepted',
    icon: 'bi-hand-thumbs-up-fill',
    text: 'Tap “On my way” when you set off to the customer.',
    fuelText: 'Buy the fuel at the pump, then tap “On my way”.',
  },
  ON_THE_WAY: {
    label: 'On the way',
    icon: 'bi-scooter',
    text: 'Drive to the customer. Tap “I have arrived” at the car.',
  },
  ARRIVED: {
    label: 'At the car',
    icon: 'bi-geo-alt-fill',
    text: 'Ask the customer for their 4-digit OTP to start the work.',
  },
  IN_PROGRESS: {
    label: 'Work in progress',
    icon: 'bi-tools',
    text: 'Finish the job, then tap “Complete the job”.',
  },
  COMPLETED: {
    label: 'Job completed',
    icon: 'bi-check-circle-fill',
    text: 'Well done! Collect the payment and upload the receipt if needed.',
  },
  CANCELLED: {
    label: 'Cancelled',
    icon: 'bi-x-circle-fill',
    text: 'The customer cancelled this job.',
  },
}

// The ONE button for the next step: PATCH /requests/:id/status { status }
export const NEXT_ACTION = {
  ACCEPTED: { status: 'ON_THE_WAY', label: 'On my way', icon: 'bi-scooter', toast: 'The customer can see you coming.' },
  ON_THE_WAY: {
    status: 'ARRIVED',
    label: 'I have arrived',
    icon: 'bi-geo-alt-fill',
    toast: 'Ask the customer for their OTP.',
  },
}

// Google Maps turn-by-turn directions to the customer, in a new tab
// (on a phone it opens the Google Maps app)
export const directionsUrl = (lat, lng) =>
  `https://www.google.com/maps/dir/?api=1&destination=${Number(lat)},${Number(lng)}&travelmode=driving`
