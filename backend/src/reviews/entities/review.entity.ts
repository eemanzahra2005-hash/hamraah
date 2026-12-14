// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Check, Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { ServiceRequest } from '../../requests/entities/service-request.entity';

// Customer's rating of a completed request.
// @Check adds a database CHECK constraint, so a rating of 0 or 6 is impossible.
@Entity('reviews')
@Check('"rating" BETWEEN 1 AND 5')
export class Review extends AppBaseEntity {
  // One-to-one: only one review per request
  @OneToOne(() => ServiceRequest, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn()
  request: ServiceRequest;

  @Column({ type: 'smallint' })
  rating: number; // 1 - 5 stars

  @Column({ type: 'text', nullable: true })
  comment: string | null;
}
