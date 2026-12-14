// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, ManyToOne } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { VerificationStatus } from '../enums';
import { AppBaseEntity } from './app-base.entity';

// Base class for accounts that an ADMIN must approve before they can work:
// Partner (petrol pump / workshop) and ProviderProfile (field worker).
// Both tables inherit these columns, so the approval fields and rules are
// written once (inheritance), like AppBaseEntity does for id and dates.
export abstract class VerifiableEntity extends AppBaseEntity {
  @Column({
    type: 'enum',
    enum: VerificationStatus,
    default: VerificationStatus.PENDING,
  })
  verificationStatus: VerificationStatus;

  // Uploaded CNIC / licence / business registration (image or PDF).
  // Saved under backend/uploads, so this is a URL like /uploads/provider-<uuid>.pdf
  @Column({ type: 'varchar', nullable: true })
  documentUrl: string | null;

  // Many-to-one: the ADMIN who made the last decision (approved OR rejected).
  // SET NULL: deleting that admin account keeps the decision itself.
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  verifiedBy: User | null;

  // When the admin made that decision
  @Column({ type: 'timestamptz', nullable: true })
  verifiedAt: Date | null;

  // Why the application was rejected (shown to the partner / provider)
  @Column({ type: 'text', nullable: true })
  rejectionReason: string | null;
}
