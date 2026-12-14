// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Check, Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { numericTransformer } from '../../common/transformers/numeric.transformer';
import { User } from '../../users/entities/user.entity';

// Day 5: one wallet per user, holding the CURRENT balance.
// Every change goes through WalletService.post(), which locks this row
// (SELECT ... FOR UPDATE) first: two payments at the same moment are done
// one after the other, so neither can spend money the other already spent.
// The CHECK constraint is the last safety net: PostgreSQL itself refuses a
// negative balance, even if a bug in our code tried to save one.
@Entity('wallets')
@Check('"balance" >= 0')
export class Wallet extends AppBaseEntity {
  // One-to-one: the foreign key userId is UNIQUE, so a user can never get
  // a second wallet (WalletService relies on this for "create if missing")
  @OneToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'uuid' })
  userId: string;

  // PKR
  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: numericTransformer,
  })
  balance: number;
}
