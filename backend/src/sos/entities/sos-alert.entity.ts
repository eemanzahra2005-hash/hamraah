// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { SosStatus } from '../../common/enums';
import { ServiceRequest } from '../../requests/entities/service-request.entity';
import { User } from '../../users/entities/user.entity';

// Day 6: one press of the SOS button. Saved first, so that even if the
// notifications or the socket fail, the admin list still shows it.
@Entity('sos_alerts')
// The admin list: "OPEN ones first, newest first"
@Index(['status', 'createdAt'])
export class SosAlert extends AppBaseEntity {
  // Many-to-one: a customer can press SOS more than once.
  // CASCADE: deleting the account deletes its alerts.
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'uuid' })
  userId: string;

  // Where the customer was when they pressed SOS
  @Column({ type: 'double precision' })
  lat: number;

  @Column({ type: 'double precision' })
  lng: number;

  // The job it happened during (optional). SET NULL: the alert stays in the
  // history even if the request is ever deleted.
  @ManyToOne(() => ServiceRequest, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'requestId' })
  request: ServiceRequest | null;

  @Column({ type: 'uuid', nullable: true })
  requestId: string | null;

  // What the customer typed, e.g. "Car hit a pole, my child is hurt"
  @Column({ type: 'varchar', length: 500, nullable: true })
  message: string | null;

  @Column({ type: 'enum', enum: SosStatus, default: SosStatus.OPEN })
  status: SosStatus;

  // Filled in by PATCH /api/admin/sos/:id/resolve
  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'resolvedById' })
  resolvedBy: User | null;

  @Column({ type: 'uuid', nullable: true })
  resolvedById: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  resolutionNote: string | null;
}
