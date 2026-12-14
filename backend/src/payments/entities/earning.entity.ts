// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
} from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { ServiceCode } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { Partner } from '../../partners/entities/partner.entity';
import { ProviderProfile } from '../../providers/entities/provider-profile.entity';
import { ServiceRequest } from '../../requests/entities/service-request.entity';

const money = {
  type: 'decimal' as const,
  precision: 10,
  scale: 2,
  transformer: numericTransformer,
};

// Day 5: how the money of ONE paid, completed job is split.
//   grossAmount      = the final price the customer paid
//   fuelAmount       = the fuel itself (goes to the partner pump, no commission)
//   serviceAmount    = grossAmount - fuelAmount
//   commissionAmount = PLATFORM_COMMISSION_PERCENT of serviceAmount (Hamraah)
//   providerAmount   = serviceAmount - commissionAmount (the provider)
// Created once, when the request becomes fully paid. The percent is copied
// in, so changing the setting later does not change old earnings.
@Entity('earnings')
export class Earning extends AppBaseEntity {
  // One-to-one: the UNIQUE requestId makes "create it once" a database rule
  @OneToOne(() => ServiceRequest, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request: ServiceRequest;

  @Column({ type: 'uuid' })
  requestId: string;

  @ManyToOne(() => ProviderProfile, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'providerId' })
  provider: ProviderProfile;

  @Index()
  @Column({ type: 'uuid' })
  providerId: string;

  // The provider's pump / workshop at the time of the job (partner earnings)
  @ManyToOne(() => Partner, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'partnerId' })
  partner: Partner | null;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  partnerId: string | null;

  // Copied from the request, so totals per service need no join
  @Column({ type: 'enum', enum: ServiceCode })
  serviceCode: ServiceCode;

  @Column(money)
  grossAmount: number;

  @Column(money)
  fuelAmount: number;

  @Column(money)
  serviceAmount: number;

  @Column({ ...money, precision: 5 })
  commissionPercent: number;

  @Column(money)
  commissionAmount: number;

  @Column(money)
  providerAmount: number;

  // When the job became fully paid (the earnings periods use this)
  @Index()
  @Column({ type: 'timestamptz' })
  earnedAt: Date;
}
