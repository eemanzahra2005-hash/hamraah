// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { ServiceCode } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';

// The 5 services a customer can book, with their fixed pricing
@Entity('service_types')
export class ServiceType extends AppBaseEntity {
  @Column({ type: 'enum', enum: ServiceCode, unique: true })
  code: ServiceCode;

  @Column({ type: 'varchar', length: 60 })
  name: string;

  @Column({ type: 'text' })
  description: string;

  // Fixed call-out fee in PKR
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  baseFee: number;

  // PKR charged per km the provider travels (or per km towed)
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  perKmRate: number;

  // Admin can switch a service off without deleting it
  @Column({ type: 'boolean', default: true })
  isActive: boolean;
}
