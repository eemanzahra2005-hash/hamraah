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
import { VerifiableEntity } from '../../common/entities/verifiable.entity';
import { ProviderVehicleType } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { Partner } from '../../partners/entities/partner.entity';
import { ServiceType } from '../../service-types/entities/service-type.entity';
import { User } from '../../users/entities/user.entity';

// Extra details for a PROVIDER user (fuel rider, mechanic, tow driver...).
// verificationStatus, documentUrl, verifiedBy, verifiedAt and rejectionReason
// come from VerifiableEntity (Day 3): an ADMIN must approve the provider first.
@Entity('provider_profiles')
export class ProviderProfile extends VerifiableEntity {
  // One-to-one: each provider account has exactly one profile
  @OneToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn()
  user: User;

  // Many-to-one, optional: a fuel rider works for a petrol pump,
  // a mechanic may work for a workshop, others are independent (null).
  // (partner) => partner.providers links it to the inverse one-to-many side.
  @ManyToOne(() => Partner, (partner) => partner.providers, {
    nullable: true,
    onDelete: 'SET NULL',
  })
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

  // Day 5: set when the average drops below 3.0 after at least 5 reviews
  // (see reviews/rating-math.ts). The admin sees these providers with
  // GET /api/admin/providers?flagged=true. It is a flag for a human to look
  // at, not an automatic ban: the provider can still work.
  @Index()
  @Column({ type: 'boolean', default: false })
  isFlagged: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  flaggedAt: Date | null;
}
