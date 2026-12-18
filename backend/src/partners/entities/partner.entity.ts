// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  OneToMany,
  OneToOne,
} from 'typeorm';
import { VerifiableEntity } from '../../common/entities/verifiable.entity';
import { PartnerType } from '../../common/enums';
import { ProviderProfile } from '../../providers/entities/provider-profile.entity';
import { ServiceType } from '../../service-types/entities/service-type.entity';
import { User } from '../../users/entities/user.entity';

// A registered business: a petrol pump (supplies fuel through its riders)
// or a workshop (supplies mechanics). Must be APPROVED by admin to get jobs.
// verificationStatus, documentUrl, verifiedBy, verifiedAt and rejectionReason
// come from VerifiableEntity (Day 3).
@Entity('partners')
export class Partner extends VerifiableEntity {
  // One-to-one: one PARTNER user account owns exactly one business.
  // @JoinColumn puts the foreign key (ownerId) in this table.
  @OneToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn()
  owner: User;

  @Column({ type: 'varchar', length: 120 })
  businessName: string;

  @Column({ type: 'enum', enum: PartnerType })
  type: PartnerType;

  @Column({ type: 'varchar', length: 80 })
  area: string; // e.g. Blue Area, Saddar

  @Column({ type: 'varchar', length: 255 })
  address: string;

  // Map coordinates. 'double precision' comes back from Postgres as a JS number.
  @Column({ type: 'double precision' })
  lat: number;

  @Column({ type: 'double precision' })
  lng: number;

  // Business phone shown on the map (landline or mobile)
  @Column({ type: 'varchar', length: 20 })
  phone: string;

  // One-to-many (Day 3): the riders / mechanics who work for this business.
  // This is the inverse side of ProviderProfile.partner: no column is added
  // here, it only lets us load or count a partner's providers.
  @OneToMany(() => ProviderProfile, (provider) => provider.partner)
  providers: ProviderProfile[];

  // Day 11: the services the business offers (onboarding and profile).
  // Many-to-many, like ProviderProfile.services: TypeORM creates the join
  // table "partner_services" (partnersId + serviceTypesId). Which codes fit
  // which business type is checked in partner-services.ts.
  @ManyToMany(() => ServiceType)
  @JoinTable({ name: 'partner_services' })
  services: ServiceType[];
}
