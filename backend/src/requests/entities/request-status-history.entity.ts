// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { RequestStatus } from '../../common/enums';
import { User } from '../../users/entities/user.entity';
import { ServiceRequest } from './service-request.entity';

// Timeline of a request: one row every time its status changes.
// createdAt (from AppBaseEntity) tells us when it happened.
@Entity('request_status_history')
export class RequestStatusHistory extends AppBaseEntity {
  // Many history rows belong to one request; deleted together with it
  @ManyToOne(() => ServiceRequest, (request) => request.history, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  request: ServiceRequest;

  @Column({ type: 'enum', enum: RequestStatus })
  status: RequestStatus;

  @Column({ type: 'text', nullable: true })
  note: string | null; // e.g. cancel reason

  // Who changed it (customer, provider or admin); null = done by the system
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  changedBy: User | null;
}
