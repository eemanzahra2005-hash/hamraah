// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToOne,
} from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { ProviderVehicleType, VerificationStatus } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { Partner } from '../../partners/entities/partner.entity';
import { ServiceType } from '../../service-types/entities/service-type.entity';
import { User } from '../../users/entities/user.entity';

// Extra details for a PROVIDER user (fuel rider, mechanic, tow driver...)
@Entity('provider_profiles')
export class ProviderProfile extends AppBaseEntity {
  // One-to-one: each provider account has exactly one profile
  @OneToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn()
  user: User;

  // Many-to-one, optional: a fuel rider works for a petrol pump,
  // a mechanic may work for a workshop, others are independent (null).
  @ManyToOne(() => Partner, { nullable: true, onDelete: 'SET NULL' })
  partner: Partner | null;

  // Many-to-many: a provider can offer several services and a service has
  // many providers. TypeORM creates the join table "provider_services".
  @ManyToMany(() => ServiceType)
  @JoinTable({ name: 'provider_services' })
  services: ServiceType[];

  @Column({ type: 'enum', enum: ProviderVehicleType })
  vehicleType: ProviderVehicleType;

  // National ID card number, e.g. 61101-1234567-1
  @Column({ type: 'varchar', length: 15, unique: true })
  cnicNumber: string;

  // Uploaded CNIC / licence scan (upload comes in a later day)
  @Column({ type: 'varchar', nullable: true })
  documentUrl: string | null;

  @Column({
    type: 'enum',
    enum: VerificationStatus,
    default: VerificationStatus.PENDING,
  })
  verificationStatus: VerificationStatus;

  // Indexed because every new request searches for online providers
  @Index()
  @Column({ type: 'boolean', default: false })
  isOnline: boolean;

  // Last known GPS position, updated while the provider is online
  @Column({ type: 'double precision', nullable: true })
  currentLat: number | null;

  @Column({ type: 'double precision', nullable: true })
  currentLng: number | null;

  // Average of all review ratings (0.00 - 5.00)
  @Column({
    type: 'decimal',
    precision: 3,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  ratingAvg: number;

  @Column({ type: 'int', default: 0 })
  ratingCount: number;
}
