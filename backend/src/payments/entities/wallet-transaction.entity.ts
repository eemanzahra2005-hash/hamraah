// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { WalletTransactionType } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { User } from '../../users/entities/user.entity';
import { Payment } from './payment.entity';

// Wallet ledger: every top-up, spend or refund is one row, never changed
// afterwards. balanceAfter is the balance right after this row (Day 5:
// written by WalletService while the wallet row is locked), so the history
// can be checked line by line: previous balanceAfter +/- amount.
@Entity('wallet_transactions')
// "My transactions, newest first"
@Index(['userId', 'createdAt'])
export class WalletTransaction extends AppBaseEntity {
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'uuid' })
  userId: string;

  // Always positive; type says if it was added or taken
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  amount: number;

  @Column({ type: 'enum', enum: WalletTransactionType })
  type: WalletTransactionType;

  @Column({ type: 'varchar', length: 150 })
  reason: string; // e.g. "Top-up via JAZZCASH", "Fuel for request 1a2b3c4d"

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    transformer: numericTransformer,
  })
  balanceAfter: number;

  // Day 5: the payment this row belongs to (null for a top-up)
  @ManyToOne(() => Payment, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'paymentId' })
  payment: Payment | null;

  @Column({ type: 'uuid', nullable: true })
  paymentId: string | null;
}
