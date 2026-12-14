// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { ContactRelation } from '../../common/enums';
import { User } from '../../users/entities/user.entity';

// People to alert when the user presses SOS (used by the SOS feature later).
// A user can save at most 3 (checked in EmergencyContactsService).
@Entity('emergency_contacts')
// The same number cannot be saved twice by one user
@Index(['userId', 'phone'], { unique: true })
export class EmergencyContact extends AppBaseEntity {
  // Many-to-one: one user has up to 3 contacts.
  // CASCADE: deleting the user deletes their contacts too.
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  // Same foreign key column as a plain field, for simple "is it mine?" queries
  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({ type: 'enum', enum: ContactRelation })
  relation: ContactRelation;
}
