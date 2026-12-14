// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { OfferStatus } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { ProviderProfile } from '../../providers/entities/provider-profile.entity';
import { ServiceRequest } from './service-request.entity';

// Day 4: "this request was offered to this provider". DispatchService
// offers a request to ONE provider at a time for 45 seconds; each try is
// one row, so the admin can see who was asked and what they answered.
@Entity('request_offers')
// Indexed: "my open offers" is searched every time a provider checks
@Index(['providerId', 'status'])
export class RequestOffer extends AppBaseEntity {
  // Many offers belong to one request; deleted together with it
  @ManyToOne(() => ServiceRequest, (request) => request.offers, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'requestId' })
  request: ServiceRequest;

  @Column({ type: 'uuid' })
  requestId: string;

  // Many offers can go to one provider (over time)
  @ManyToOne(() => ProviderProfile, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'providerId' })
  provider: ProviderProfile;

  @Column({ type: 'uuid' })
  providerId: string;

  @Column({ type: 'enum', enum: OfferStatus, default: OfferStatus.OFFERED })
  status: OfferStatus;

  // The provider must answer before this moment (created + 45 seconds)
  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  // When the provider accepted / rejected, or when the offer expired
  @Column({ type: 'timestamptz', nullable: true })
  respondedAt: Date | null;

  // Search round of the request (a retry by the customer starts round 2...)
  @Column({ type: 'int', default: 1 })
  round: number;

  // Road distance and ETA from this provider to the customer
  @Column({
    type: 'decimal',
    precision: 6,
    scale: 2,
    transformer: numericTransformer,
  })
  distanceKm: number;

  @Column({ type: 'int' })
  etaMinutes: number;

  // Optional reason when the provider rejects
  @Column({ type: 'varchar', length: 300, nullable: true })
  rejectReason: string | null;
}
