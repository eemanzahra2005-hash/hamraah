// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { NotificationType } from '../../common/enums';
import { User } from '../../users/entities/user.entity';

// Day 5: one message for one user ("Usman accepted your request").
// Saved in the database AND pushed live over Socket.io: if the app was
// closed, or the frontend falls back to polling, GET /notifications/me
// still shows everything that happened.
@Entity('notifications')
// "My notifications, newest first" is the only way the table is read
@Index(['userId', 'createdAt'])
export class Notification extends AppBaseEntity {
  // Many notifications belong to one user; deleted together with the account
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'enum', enum: NotificationType })
  type: NotificationType;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'text' })
  body: string;

  // Ids the app needs to open the right screen, e.g. { requestId, paymentId }
  @Column({ type: 'jsonb', nullable: true })
  data: Record<string, unknown> | null;

  // null = unread
  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;
}
