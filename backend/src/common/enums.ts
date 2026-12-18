// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// All enums in one place. TypeORM stores each one as a PostgreSQL ENUM type,
// so the database itself rejects values that are not in the list.

// Who is using the app
export enum Role {
  CUSTOMER = 'CUSTOMER', // person whose car/bike broke down
  PROVIDER = 'PROVIDER', // field worker: fuel rider, mechanic, tow driver...
  PARTNER = 'PARTNER', // petrol pump or workshop owner
  ADMIN = 'ADMIN',
}

export enum VehicleType {
  CAR = 'CAR',
  BIKE = 'BIKE',
}

export enum FuelType {
  PETROL = 'PETROL',
  HIGH_OCTANE = 'HIGH_OCTANE',
  DIESEL = 'DIESEL',
}

export enum Transmission {
  MANUAL = 'MANUAL',
  AUTOMATIC = 'AUTOMATIC',
}

export enum PartnerType {
  PETROL_PUMP = 'PETROL_PUMP',
  WORKSHOP = 'WORKSHOP',
}

// Used for partners and providers: admin must approve them first
export enum VerificationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

// The 5 services a customer can book
export enum ServiceCode {
  FUEL = 'FUEL',
  TYRE = 'TYRE',
  MECHANIC = 'MECHANIC',
  BATTERY = 'BATTERY',
  TOWING = 'TOWING',
}

// What the provider drives to reach the customer
export enum ProviderVehicleType {
  BIKE = 'BIKE',
  CAR = 'CAR',
  PICKUP = 'PICKUP',
  TOW_TRUCK = 'TOW_TRUCK',
}

// Life cycle of a service request, in order
export enum RequestStatus {
  REQUESTED = 'REQUESTED',
  SEARCHING = 'SEARCHING',
  ACCEPTED = 'ACCEPTED',
  ON_THE_WAY = 'ON_THE_WAY',
  ARRIVED = 'ARRIVED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

// Day 4: one offer of a request to one provider (see RequestOffer).
// OFFERED = waiting 45 seconds for an answer; EXPIRED = no answer in time,
// or the offer was withdrawn because the customer cancelled.
export enum OfferStatus {
  OFFERED = 'OFFERED',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  EXPIRED = 'EXPIRED',
}

// ---------- Day 4: the details a customer fills in for each service ----------

// Which tyre is flat. Bikes only have FRONT and REAR.
export enum TyrePosition {
  FRONT_LEFT = 'FRONT_LEFT',
  FRONT_RIGHT = 'FRONT_RIGHT',
  REAR_LEFT = 'REAR_LEFT',
  REAR_RIGHT = 'REAR_RIGHT',
  FRONT = 'FRONT',
  REAR = 'REAR',
}

export enum TubeType {
  TUBE = 'TUBE',
  TUBELESS = 'TUBELESS',
}

export enum TyreProblem {
  PUNCTURE = 'PUNCTURE',
  BURST = 'BURST',
  LOW_PRESSURE = 'LOW_PRESSURE',
  CHANGE_TO_SPARE = 'CHANGE_TO_SPARE',
}

export enum MechanicProblem {
  ENGINE_WONT_START = 'ENGINE_WONT_START',
  OVERHEATING = 'OVERHEATING',
  BRAKES = 'BRAKES',
  CLUTCH_OR_GEAR = 'CLUTCH_OR_GEAR',
  ELECTRICAL = 'ELECTRICAL',
  STRANGE_NOISE = 'STRANGE_NOISE',
  OIL_LEAK = 'OIL_LEAK',
  OTHER = 'OTHER',
}

// BATTERY: a jump-start, or a new battery (the battery itself is paid separately)
export enum BatteryService {
  JUMP_START = 'JUMP_START',
  REPLACEMENT = 'REPLACEMENT',
}

export enum PaymentMethod {
  CASH = 'CASH',
  CARD = 'CARD',
  WALLET = 'WALLET',
  JAZZCASH = 'JAZZCASH',
  EASYPAISA = 'EASYPAISA',
}

// FUEL_PREPAY = fuel paid before the rider leaves the pump, SERVICE = the service fee
export enum PaymentType {
  FUEL_PREPAY = 'FUEL_PREPAY',
  SERVICE = 'SERVICE',
}

// Day 5: PENDING = waiting (cash not collected yet, or the gateway is still
// answering); FAILED = declined by the gateway, or cash never collected
// because the request was cancelled. REFUNDED = the money went back to the
// customer's wallet.
export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  REFUNDED = 'REFUNDED',
  FAILED = 'FAILED',
}

export enum WalletTransactionType {
  CREDIT = 'CREDIT', // money added
  DEBIT = 'DEBIT', // money spent
}

// How an emergency contact is related to the user (shown in the SOS message)
export enum ContactRelation {
  FATHER = 'FATHER',
  MOTHER = 'MOTHER',
  SPOUSE = 'SPOUSE',
  BROTHER = 'BROTHER',
  SISTER = 'SISTER',
  SON = 'SON',
  DAUGHTER = 'DAUGHTER',
  RELATIVE = 'RELATIVE',
  FRIEND = 'FRIEND',
  OTHER = 'OTHER',
}

// Keys of the admin-editable settings table
export enum SettingKey {
  FUEL_PRICE_PETROL = 'FUEL_PRICE_PETROL',
  FUEL_PRICE_HIGH_OCTANE = 'FUEL_PRICE_HIGH_OCTANE',
  FUEL_PRICE_DIESEL = 'FUEL_PRICE_DIESEL',
  DELIVERY_FEE_PER_KM = 'DELIVERY_FEE_PER_KM',
  NIGHT_SURCHARGE_PERCENT = 'NIGHT_SURCHARGE_PERCENT',
  NIGHT_START_HOUR = 'NIGHT_START_HOUR',
  NIGHT_END_HOUR = 'NIGHT_END_HOUR',
  // Day 4: charged when a customer cancels after a provider accepted
  CANCELLATION_FEE = 'CANCELLATION_FEE',
  // Day 5: the platform's share of the SERVICE part of every paid job (10)
  PLATFORM_COMMISSION_PERCENT = 'PLATFORM_COMMISSION_PERCENT',
}

// ---------- Day 5 ----------

// What a notification is about (the app shows a different icon for each)
export enum NotificationType {
  REQUEST_STATUS = 'REQUEST_STATUS', // accepted, on the way, arrived, completed...
  NEW_OFFER = 'NEW_OFFER', // a provider has 45 s to accept a job
  PAYMENT = 'PAYMENT', // paid, failed, refunded, cash to collect
  WALLET = 'WALLET', // top-up
  REVIEW = 'REVIEW', // a provider received a rating
  RECEIPT_MISMATCH = 'RECEIPT_MISMATCH', // fuel receipt does not match the order
  RECEIPT_UNREADABLE = 'RECEIPT_UNREADABLE', // OCR could not read it: admin checks
  PROVIDER_FLAGGED = 'PROVIDER_FLAGGED', // rating fell below 3.0
  SOS = 'SOS', // Day 6: a customer pressed SOS (admins, the job's partner)
}

// Result of comparing a fuel receipt (OCR) with the order
export enum ReceiptCheckStatus {
  MATCH = 'MATCH', // litres and amount within 5%
  MISMATCH = 'MISMATCH', // at least one is more than 5% off
  UNREADABLE = 'UNREADABLE', // OCR could not read both numbers
}

// ---------- Day 6 ----------

// An SOS alert stays OPEN until an admin has dealt with it
export enum SosStatus {
  OPEN = 'OPEN',
  RESOLVED = 'RESOLVED',
}

// ---------- Day 10 ----------

// The documents a provider uploads in the onboarding wizard, one file each.
// The admin checks them before approving (see ProviderProfile.documents).
export enum ProviderDocumentType {
  CNIC_FRONT = 'CNIC_FRONT',
  CNIC_BACK = 'CNIC_BACK',
  LICENCE = 'LICENCE', // driving licence
  PHOTO = 'PHOTO', // profile photo (an image, never a PDF)
}

// ---------- Day 12 ----------

// How urgent a dashboard warning light is, worst first. The UI colours:
// STOP_NOW = danger red, SERVICE_SOON = warning yellow, INFO = info blue.
export enum WarningSeverity {
  STOP_NOW = 'STOP_NOW', // stop safely, do not drive on
  SERVICE_SOON = 'SERVICE_SOON', // drive carefully, see a mechanic soon
  INFO = 'INFO', // a reminder, not a fault
}
