// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WalletTransaction } from './entities/wallet-transaction.entity';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(WalletTransaction)
    private readonly walletRepo: Repository<WalletTransaction>,
  ) {}

  // Current wallet balance = balanceAfter of the latest transaction (0 if none)
  async getWalletBalance(userId: string): Promise<number> {
    const last = await this.walletRepo.findOne({
      where: { user: { id: userId } },
      order: { createdAt: 'DESC' },
    });
    return last ? last.balanceAfter : 0;
  }
}
