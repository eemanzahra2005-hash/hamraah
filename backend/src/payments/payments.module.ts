// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from './entities/payment.entity';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { PaymentsService } from './payments.service';

@Module({
  imports: [TypeOrmModule.forFeature([Payment, WalletTransaction])],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
