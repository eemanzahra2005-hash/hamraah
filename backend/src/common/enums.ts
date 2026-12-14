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

export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  REFUNDED = 'REFUNDED',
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
}
