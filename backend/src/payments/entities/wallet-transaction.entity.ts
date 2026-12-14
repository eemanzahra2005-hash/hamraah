// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { WalletTransactionType } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { User } from '../../users/entities/user.entity';

// Wallet ledger: every top-up or spend is one row.
// balanceAfter keeps the running balance, so the current balance is
// simply the balanceAfter of the user's latest transaction.
@Entity('wallet_transactions')
export class WalletTransaction extends AppBaseEntity {
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  user: User;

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
  reason: string; // e.g. "Top-up via JazzCash", "Payment for fuel delivery"

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  balanceAfter: number;
}
