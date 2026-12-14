// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
} from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { ProviderProfile } from '../../providers/entities/provider-profile.entity';
import { ServiceRequest } from '../../requests/entities/service-request.entity';
import { User } from '../../users/entities/user.entity';

// Customer's rating of a completed request.
// @Check adds a database CHECK constraint, so a rating of 0 or 6 is impossible.
@Entity('reviews')
@Check('"rating" BETWEEN 1 AND 5')
export class Review extends AppBaseEntity {
  // One-to-one: only one review per request (the join column is UNIQUE,
  // so "review once" is also a database rule, not only an if-statement)
  @OneToOne(() => ServiceRequest, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request: ServiceRequest;

  // Day 5: plain id columns next to the relations, so the service can
  // filter and insert without loading whole objects
  @Column({ type: 'uuid' })
  requestId: string;

  // Copied from the request: GET /api/providers/:id/reviews filters on it
  // (indexed) without joining service_requests
  @ManyToOne(() => ProviderProfile, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'providerId' })
  provider: ProviderProfile;

  @Index()
  @Column({ type: 'uuid' })
  providerId: string;

  // The customer who wrote it
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customerId' })
  customer: User;

  @Column({ type: 'uuid' })
  customerId: string;

  @Column({ type: 'smallint' })
  rating: number; // 1 - 5 stars

  @Column({ type: 'text', nullable: true })
  comment: string | null;
}
