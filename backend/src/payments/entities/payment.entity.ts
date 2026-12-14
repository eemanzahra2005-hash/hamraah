// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { PaymentMethod, PaymentStatus, PaymentType } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { ServiceRequest } from '../../requests/entities/service-request.entity';
import { User } from '../../users/entities/user.entity';

// A payment for a request. A fuel order can have two:
// FUEL_PREPAY (the fuel itself, paid when the rider accepts) and SERVICE
// (the service fee, paid after COMPLETED). Other services only have SERVICE.
@Entity('payments')
// Day 5: at most ONE live (PENDING or PAID) payment of each type per request.
// A PARTIAL UNIQUE INDEX, like the "one active request" index of Day 4:
// even two "pay" clicks at the same instant cannot charge the customer
// twice. FAILED and REFUNDED rows are history and do not count.
@Index('UQ_payments_one_live_payment_per_type', ['requestId', 'type'], {
  unique: true,
  where: `"status" IN ('PENDING', 'PAID')`,
})
export class Payment extends AppBaseEntity {
  // @JoinColumn + @Column on the same name: the relation and the plain id
  @ManyToOne(() => ServiceRequest, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request: ServiceRequest;

  @Column({ type: 'uuid' })
  requestId: string;

  // The customer who pays
  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'payerId' })
  payer: User;

  @Column({ type: 'uuid' })
  payerId: string;

  @Column({ type: 'enum', enum: PaymentMethod })
  method: PaymentMethod;

  @Column({ type: 'enum', enum: PaymentType })
  type: PaymentType;

  // PKR, worked out by the server (the client never sends an amount)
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

  // Transaction id from the card / JazzCash / Easypaisa gateway. Day 5: we
  // never store a card number, only the gateway's reference.
  @Column({ type: 'varchar', length: 100, nullable: true })
  reference: string | null;

  // Day 5: money given back to the wallet. Equal to amount when REFUNDED;
  // less when only part was refunded (fewer litres delivered than ordered).
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  refundedAmount: number;

  // Why the gateway declined it (FAILED)
  @Column({ type: 'varchar', length: 200, nullable: true })
  failureReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  refundedAt: Date | null;

  // CASH: the provider who confirmed that they received the money
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'confirmedById' })
  confirmedBy: User | null;

  @Column({ type: 'uuid', nullable: true })
  confirmedById: string | null;
}
