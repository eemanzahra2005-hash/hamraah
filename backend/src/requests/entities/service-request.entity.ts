// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Column,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  VersionColumn,
} from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { FuelType, RequestStatus } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { Partner } from '../../partners/entities/partner.entity';
import { ProviderProfile } from '../../providers/entities/provider-profile.entity';
import { ServiceType } from '../../service-types/entities/service-type.entity';
import { User } from '../../users/entities/user.entity';
import { Vehicle } from '../../vehicles/entities/vehicle.entity';
import { RequestStatusHistory } from './request-status-history.entity';

// Details that depend on the service type, stored in one JSONB column
export interface RequestDetails {
  litres?: number; // FUEL
  fuelType?: FuelType; // FUEL
  tyrePosition?: string; // TYRE, e.g. FRONT_LEFT or REAR
  tubeType?: 'TUBE' | 'TUBELESS'; // TYRE
  problem?: string; // MECHANIC / BATTERY / TOWING, customer's description
}

// How the price was worked out, shown to the customer before booking
export interface PriceBreakdown {
  baseFee: number;
  distanceFee: number;
  fuelCost?: number;
  nightSurcharge?: number;
  total: number;
}

// One booking: "my car needs X at this location"
@Entity('service_requests')
export class ServiceRequest extends AppBaseEntity {
  @ManyToOne(() => User, { nullable: false })
  customer: User;

  @ManyToOne(() => Vehicle, { nullable: false })
  vehicle: Vehicle;

  @ManyToOne(() => ServiceType, { nullable: false })
  serviceType: ServiceType;

  // Empty until a provider accepts the job
  @ManyToOne(() => ProviderProfile, { nullable: true, onDelete: 'SET NULL' })
  provider: ProviderProfile | null;

  // Pump that supplies the fuel, or workshop of the mechanic
  @ManyToOne(() => Partner, { nullable: true, onDelete: 'SET NULL' })
  partner: Partner | null;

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

  @Column({ type: 'jsonb', nullable: true })
  priceBreakdown: PriceBreakdown | null;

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

  // Short code the customer tells the provider on arrival, to confirm the right person came
  @Column({ type: 'varchar', length: 6, nullable: true })
  otpCode: string | null;

  // Random token for the public "track my help" link shared with family
  @Column({ type: 'varchar', length: 64, unique: true, nullable: true })
  shareToken: string | null;

  // Optimistic locking: TypeORM adds 1 to this number on every update.
  // If two providers try to accept the same request at the same time,
  // the second update sees an old version and fails instead of overwriting.
  @VersionColumn()
  version: number;

  // One-to-many: every status change is saved as a history row
  @OneToMany(() => RequestStatusHistory, (history) => history.request)
  history: RequestStatusHistory[];
}
