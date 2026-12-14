// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { PaymentMethod, PaymentStatus, PaymentType } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { ServiceRequest } from '../../requests/entities/service-request.entity';
import { User } from '../../users/entities/user.entity';

// A payment for a request. A fuel order can have two:
// FUEL_PREPAY (the fuel itself) and SERVICE (delivery / service fee).
@Entity('payments')
export class Payment extends AppBaseEntity {
  @ManyToOne(() => ServiceRequest, { nullable: false, onDelete: 'CASCADE' })
  request: ServiceRequest;

  @ManyToOne(() => User, { nullable: false })
  payer: User;

  @Column({ type: 'enum', enum: PaymentMethod })
  method: PaymentMethod;

  @Column({ type: 'enum', enum: PaymentType })
  type: PaymentType;

  // PKR
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  amount: number;

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  status: PaymentStatus;

  // Transaction id from JazzCash / Easypaisa / card gateway
  @Column({ type: 'varchar', length: 100, nullable: true })
  reference: string | null;
}
