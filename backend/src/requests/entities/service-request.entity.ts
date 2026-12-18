// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  VersionColumn,
} from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import {
  BatteryService,
  FuelType,
  MechanicProblem,
  ReceiptCheckStatus,
  RequestStatus,
  TubeType,
  TyrePosition,
  TyreProblem,
} from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { Partner } from '../../partners/entities/partner.entity';
import type { PriceLine } from '../../pricing/pricing-strategy.interface';
import { ProviderProfile } from '../../providers/entities/provider-profile.entity';
import { ServiceType } from '../../service-types/entities/service-type.entity';
import { User } from '../../users/entities/user.entity';
import { Vehicle } from '../../vehicles/entities/vehicle.entity';
import { RequestOffer } from './request-offer.entity';
import { RequestStatusHistory } from './request-status-history.entity';

// Details that depend on the service type, stored in one JSONB column.
// Day 4: checked per service by the DTOs in dto/request-details.dto.ts
export interface RequestDetails {
  litres?: number; // FUEL, 2 to 10
  fuelType?: FuelType; // FUEL, must match the vehicle
  litresDelivered?: number; // FUEL, sent by the rider at COMPLETED
  tyrePosition?: TyrePosition; // TYRE
  tubeType?: TubeType; // TYRE
  problem?: TyreProblem | MechanicProblem; // TYRE or MECHANIC
  notes?: string; // MECHANIC, the customer's description
  batteryService?: BatteryService; // BATTERY: jump-start or new battery
  dropOffAddress?: string; // TOWING
  dropOffLat?: number; // TOWING
  dropOffLng?: number; // TOWING
  towDistanceKm?: number; // TOWING, road distance worked out by the server
}

// Day 5: the result of reading the rider's fuel receipt with OCR and
// comparing it with the order (stored as JSONB on the request)
export interface ReceiptCheck {
  status: ReceiptCheckStatus;
  litresRead: number | null; // what OCR read on the receipt
  amountRead: number | null;
  expectedLitres: number; // litresDelivered (or the litres ordered)
  expectedAmount: number; // expectedLitres x the quoted price per litre
  tolerancePercent: number; // 5
  notes: string[]; // why, e.g. "Litres 2 L does not match 3 L (33.3% off...)"
  imageUrl: string; // /uploads/receipt-<uuid>.png
  ocrConfidence: number | null; // 0-100, from Tesseract
  ocrText: string; // what OCR read (first 500 characters; admin only)
  checkedAt: string; // ISO time
  // An admin's manual decision on an UNREADABLE receipt
  review?: {
    status: ReceiptCheckStatus;
    note: string;
    byId: string;
    byName: string;
    at: string;
  };
}

// Statuses in which a request is still "open" (not COMPLETED / CANCELLED).
// Written out here because the partial index below needs plain SQL.
const ONE_ACTIVE_REQUEST_WHERE = `"status" NOT IN ('COMPLETED', 'CANCELLED')`;

// One booking: "my car needs X at this location"
@Entity('service_requests')
// Day 4: a customer can have only ONE active request. This PARTIAL UNIQUE
// INDEX makes PostgreSQL itself refuse a second open request for the same
// customer, even if two "create" calls arrive at the same moment.
// (RequestsService checks first to give a friendly 409 message.)
@Index('UQ_service_requests_one_active_per_customer', ['customerId'], {
  unique: true,
  where: ONE_ACTIVE_REQUEST_WHERE,
})
export class ServiceRequest extends AppBaseEntity {
  // @JoinColumn + @Column on the same name (Day 2 Vehicle.ownerId pattern):
  // the relation for joins, and the plain id for quick checks such as
  // "request.customerId === user.id" without loading the user.
  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'customerId' })
  customer: User;

  @Column({ type: 'uuid' })
  customerId: string;

  @ManyToOne(() => Vehicle, { nullable: false })
  vehicle: Vehicle;

  @ManyToOne(() => ServiceType, { nullable: false })
  serviceType: ServiceType;

  // Empty until a provider accepts the job
  @ManyToOne(() => ProviderProfile, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'providerId' })
  provider: ProviderProfile | null;

  @Column({ type: 'uuid', nullable: true })
  providerId: string | null;

  // Pump that supplies the fuel, or workshop of the mechanic.
  // Copied from the provider when they accept, so the partner keeps the
  // job in its list even if the rider leaves later.
  @ManyToOne(() => Partner, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'partnerId' })
  partner: Partner | null;

  @Column({ type: 'uuid', nullable: true })
  partnerId: string | null;

  // Day 4: provider the customer picked from the quote (offered first)
  @ManyToOne(() => ProviderProfile, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'preferredProviderId' })
  preferredProvider: ProviderProfile | null;

  @Column({ type: 'uuid', nullable: true })
  preferredProviderId: string | null;

  // JSONB: flexible fields, different for each service type
  @Column({ type: 'jsonb' })
  details: RequestDetails;

  // Where the customer is waiting
  @Column({ type: 'double precision' })
  lat: number;

  @Column({ type: 'double precision' })
  lng: number;

  @Column({ type: 'varchar', length: 255 })
  address: string;

  // Indexed: admin and providers filter requests by city
  @Index()
  @Column({ type: 'varchar', length: 50 })
  city: string;

  // Indexed: we often search "all SEARCHING requests", "all active requests"...
  @Index()
  @Column({
    type: 'enum',
    enum: RequestStatus,
    default: RequestStatus.REQUESTED,
  })
  status: RequestStatus;

  // Day 4: the lines of the price (base fee, distance, fuel, night...).
  // The estimate until COMPLETED, then the final price (FUEL litres).
  @Column({ type: 'jsonb', nullable: true })
  priceBreakdown: PriceLine[] | null;

  // Fixed price quoted before booking (PKR)
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  priceEstimate: number | null;

  // Price actually charged when the job is completed (PKR)
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  finalPrice: number | null;

  // Road distance and ETA of the provider who accepted
  @Column({
    type: 'decimal',
    precision: 6,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  distanceKm: number | null;

  @Column({ type: 'int', nullable: true })
  etaMinutes: number | null;

  // Day 9: live tracking. The LAST position the assigned provider sent
  // during this job, saved on the request itself, so a customer who opens
  // (or reloads) the page sees the marker at once, and the polling
  // fallback has something to read when the socket is down.
  @Column({ type: 'double precision', nullable: true })
  providerLat: number | null;

  @Column({ type: 'double precision', nullable: true })
  providerLng: number | null;

  // Direction of travel, 0-360 degrees (0 = north): rotates the map arrow
  @Column({ type: 'real', nullable: true })
  providerHeading: number | null;

  // When that position was sent ("updated 5 s ago" on the map)
  @Column({ type: 'timestamptz', nullable: true })
  providerLocationAt: Date | null;

  // 4-digit code the customer tells the provider on arrival, to confirm the
  // right person came. select: false = like passwordHash, it is NOT loaded
  // by normal queries, so it cannot leak into a provider's response by
  // mistake. Only the customer's view and verify-otp ask for it explicitly.
  @Column({ type: 'varchar', length: 6, nullable: true, select: false })
  otpCode: string | null;

  // Day 4: wrong OTP tries; 5 wrong tries lock the OTP
  @Column({ type: 'int', default: 0 })
  otpAttempts: number;

  @Column({ type: 'timestamptz', nullable: true })
  otpVerifiedAt: Date | null;

  // Random token for the public "track my help" link shared with family.
  // Hidden like the OTP: only the customer receives it.
  @Column({
    type: 'varchar',
    length: 64,
    unique: true,
    nullable: true,
    select: false,
  })
  shareToken: string | null;

  // Day 4 dispatch: which search round this is (a retry starts a new one),
  // and whether the search gave up (nobody available / 3 offers unanswered)
  @Column({ type: 'int', default: 1 })
  dispatchRound: number;

  @Column({ type: 'boolean', default: false })
  noProviderAvailable: boolean;

  // Day 4: cancellation by the customer
  @Column({ type: 'text', nullable: true })
  cancellationReason: string | null;

  // CANCELLATION_FEE setting, charged when cancelled after a provider accepted
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  cancellationFee: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  // Day 5: FUEL only, after the rider uploads the pump receipt.
  // The admin list filters on it with SQL: receiptCheck ->> 'status'
  @Column({ type: 'jsonb', nullable: true })
  receiptCheck: ReceiptCheck | null;

  // TypeORM adds 1 to this number on every save, so a client can tell that a
  // request changed since it last read it (optimistic locking: a find with
  // lock { mode: 'optimistic', version } fails if the number moved on).
  // Day 4: accepting uses the stronger PESSIMISTIC lock instead (SELECT ...
  // FOR UPDATE in a transaction): when two providers accept at the same
  // moment, the second one waits, then sees ACCEPTED and gets 409.
  @VersionColumn()
  version: number;

  // One-to-many: every status change is saved as a history row
  @OneToMany(() => RequestStatusHistory, (history) => history.request)
  history: RequestStatusHistory[];

  // Day 4 one-to-many: every provider this request was offered to
  @OneToMany(() => RequestOffer, (offer) => offer.request)
  offers: RequestOffer[];
}
