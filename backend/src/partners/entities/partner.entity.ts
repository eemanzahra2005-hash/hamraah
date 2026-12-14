// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { PartnerType, VerificationStatus } from '../../common/enums';
import { User } from '../../users/entities/user.entity';

// A registered business: a petrol pump (supplies fuel through its riders)
// or a workshop (supplies mechanics). Must be APPROVED by admin to get jobs.
@Entity('partners')
export class Partner extends AppBaseEntity {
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

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({
    type: 'enum',
    enum: VerificationStatus,
    default: VerificationStatus.PENDING,
  })
  verificationStatus: VerificationStatus;
}
