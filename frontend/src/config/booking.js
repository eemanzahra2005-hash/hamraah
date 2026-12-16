// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// The choices of the booking form. The VALUES are the backend enums
// (backend/src/common/enums.ts) and the limits are the DTO rules
// (backend/src/requests/dto/request-details.dto.ts), so the browser never
// offers something the server would refuse.

export const FUEL_LITRES = { min: 2, max: 10 } // FuelDetailsDto: @Min(2) @Max(10)
export const MECHANIC_NOTES = { min: 5, max: 500 } // MechanicDetailsDto.notes: @Length(5, 500)
export const ADDRESS_LENGTH = { min: 5, max: 255 } // CreateRequestDto.address: @Length(5, 255)

export const FUEL_TYPES = {
  PETROL: 'Petrol',
  HIGH_OCTANE: 'High octane',
  DIESEL: 'Diesel',
}

// Bikes have FRONT / REAR, cars the four corners (checked again by the backend)
export const TYRE_POSITIONS = {
  CAR: [
    { value: 'FRONT_LEFT', label: 'Front left' },
    { value: 'FRONT_RIGHT', label: 'Front right' },
    { value: 'REAR_LEFT', label: 'Rear left' },
    { value: 'REAR_RIGHT', label: 'Rear right' },
  ],
  BIKE: [
    { value: 'FRONT', label: 'Front' },
    { value: 'REAR', label: 'Rear' },
  ],
}

export const TUBE_TYPES = [
  { value: 'TUBELESS', label: 'Tubeless' },
  { value: 'TUBE', label: 'With tube' },
]

export const TYRE_PROBLEMS = [
  { value: 'PUNCTURE', label: 'Puncture' },
  { value: 'BURST', label: 'Burst' },
  { value: 'LOW_PRESSURE', label: 'Low pressure' },
  { value: 'CHANGE_TO_SPARE', label: 'Change to spare' },
]

export const MECHANIC_PROBLEMS = [
  { value: 'ENGINE_WONT_START', label: "Engine won't start" },
  { value: 'OVERHEATING', label: 'Overheating' },
  { value: 'BRAKES', label: 'Brakes' },
  { value: 'CLUTCH_OR_GEAR', label: 'Clutch or gear' },
  { value: 'ELECTRICAL', label: 'Electrical' },
  { value: 'STRANGE_NOISE', label: 'Strange noise' },
  { value: 'OIL_LEAK', label: 'Oil leak' },
  { value: 'OTHER', label: 'Something else' },
]

export const BATTERY_SERVICES = [
  { value: 'JUMP_START', label: 'Jump-start', hint: 'Your battery is flat; a booster cable gets you going.' },
  { value: 'REPLACEMENT', label: 'New battery', hint: 'The new battery itself is paid separately.' },
]

// PaymentMethod enum. `gateway` = goes through the simulated payment gateway
export const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Cash', icon: 'bi-cash-coin', hint: 'Pay the provider; they confirm it in their app.' },
  { value: 'WALLET', label: 'Hamraah wallet', icon: 'bi-wallet2', hint: 'Paid from your wallet balance at once.' },
  {
    value: 'CARD',
    label: 'Card',
    icon: 'bi-credit-card-2-front',
    hint: 'Visa or Mastercard. Never stored.',
    gateway: true,
  },
  { value: 'JAZZCASH', label: 'JazzCash', icon: 'bi-phone', hint: 'Your JazzCash mobile account.', gateway: true },
  {
    value: 'EASYPAISA',
    label: 'Easypaisa',
    icon: 'bi-phone-fill',
    hint: 'Your Easypaisa mobile account.',
    gateway: true,
  },
]

export const paymentMethodLabel = (value) => PAYMENT_METHODS.find((m) => m.value === value)?.label ?? value

// Turns an enum value into its label: labelOf(TYRE_PROBLEMS, 'BURST') -> "Burst"
export const labelOf = (options, value) => options.find((option) => option.value === value)?.label ?? value

// One line that describes the details of a request, for cards and lists
export function describeDetails(serviceCode, details = {}) {
  switch (serviceCode) {
    case 'FUEL':
      return `${details.litres} L of ${FUEL_TYPES[details.fuelType] ?? details.fuelType}`
    case 'TYRE': {
      const positions = [...TYRE_POSITIONS.CAR, ...TYRE_POSITIONS.BIKE]
      return `${labelOf(TYRE_PROBLEMS, details.problem)} · ${labelOf(positions, details.tyrePosition)} tyre · ${labelOf(TUBE_TYPES, details.tubeType)}`
    }
    case 'MECHANIC':
      return labelOf(MECHANIC_PROBLEMS, details.problem)
    case 'BATTERY':
      return labelOf(BATTERY_SERVICES, details.batteryService)
    case 'TOWING':
      return `Tow to ${details.dropOffAddress}`
    default:
      return ''
  }
}
