// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { NotificationType, WalletTransactionType } from '../common/enums';
import { formatPkr } from '../common/money';
import { NotificationsService } from '../notifications/notifications.service';
import { TopUpDto } from './dto/payment-method.dto';
import { Wallet } from './entities/wallet.entity';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { PAYMENT_GATEWAY } from './gateway/payment-gateway.constants';
import type { PaymentGateway } from './gateway/payment-gateway.interface';
import { PaymentRequiredException } from './payment-required.exception';
import {
  balanceAfterEntry,
  MAX_TOP_UP_PKR,
  MIN_TOP_UP_PKR,
} from './wallet-math';

// One line for the ledger
export interface WalletEntry {
  userId: string;
  type: WalletTransactionType;
  amount: number;
  reason: string;
  paymentId?: string | null;
  at?: Date; // only the seed back-dates its demo history; normally "now"
}

export function toWalletTransactionView(row: WalletTransaction) {
  return {
    id: row.id,
    type: row.type,
    amount: row.amount,
    reason: row.reason,
    balanceAfter: row.balanceAfter,
    paymentId: row.paymentId,
    createdAt: row.createdAt,
  };
}

// Day 5: the customer's Hamraah wallet
@Injectable()
export class WalletService {
  constructor(
    @InjectRepository(Wallet) private readonly walletsRepo: Repository<Wallet>,
    @InjectRepository(WalletTransaction)
    private readonly transactionsRepo: Repository<WalletTransaction>,
    private readonly dataSource: DataSource,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------- THE one method for every credit and debit ----------

  // Top-ups, wallet payments, refunds and the seed all come through here.
  // Inside ONE transaction:
  //   1. lock the wallet row (SELECT ... FOR UPDATE): another post() for the
  //      same user WAITS here until we commit, so balances never get mixed
  //   2. work out the new balance (balanceAfterEntry: 402 if too low)
  //   3. save the new balance AND the ledger row with balanceAfter
  // manager: the caller's transaction (a payment, a cancel), so the money
  // and the payment are saved together or not at all. Without one, post()
  // opens its own transaction.
  async post(
    entry: WalletEntry,
    manager?: EntityManager,
  ): Promise<WalletTransaction> {
    if (!manager) {
      return this.dataSource.transaction((m) => this.post(entry, m));
    }
    const wallet = await this.lockWallet(manager, entry.userId);
    const balanceAfter = balanceAfterEntry(
      wallet.balance,
      entry.type,
      entry.amount,
    );
    await manager.update(Wallet, { id: wallet.id }, { balance: balanceAfter });
    return manager.save(
      manager.create(WalletTransaction, {
        userId: entry.userId,
        type: entry.type,
        amount: entry.amount,
        reason: entry.reason.slice(0, 150),
        paymentId: entry.paymentId ?? null,
        balanceAfter,
        // Set AFTER the lock, so the order of the rows is the order in which
        // the balance really changed (PostgreSQL's default now() would be
        // the time the transaction STARTED, before it waited for the lock).
        createdAt: entry.at ?? new Date(),
      }),
    );
  }

  // The wallet is created the first time it is needed:
  // INSERT ... ON CONFLICT DO NOTHING (orIgnore) relies on the UNIQUE
  // userId, so two first payments at the same moment still make ONE wallet.
  // Then the row is locked until the end of the transaction.
  private async lockWallet(
    manager: EntityManager,
    userId: string,
  ): Promise<Wallet> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(Wallet)
      .values({ userId, balance: 0 })
      .orIgnore()
      .execute();
    return manager.findOneOrFail(Wallet, {
      where: { userId },
      lock: { mode: 'pessimistic_write' },
    });
  }

  // ---------- GET /api/wallet/me ----------

  async getMine(userId: string, query: PaginationQueryDto) {
    const { page, limit } = query;
    const [wallet, [rows, total]] = await Promise.all([
      this.walletsRepo.findOneBy({ userId }),
      this.transactionsRepo.findAndCount({
        where: { userId },
        order: { createdAt: 'DESC' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return {
      balance: wallet?.balance ?? 0,
      currency: 'PKR',
      topUpLimits: { min: MIN_TOP_UP_PKR, max: MAX_TOP_UP_PKR },
      transactions: {
        data: rows.map(toWalletTransactionView),
        meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      },
    };
  }

  // ---------- POST /api/wallet/top-up (simulated) ----------

  // 1. charge the card / JazzCash / Easypaisa through PAYMENT_GATEWAY
  //    (outside any transaction: no row is locked while we wait for it)
  // 2. only if it succeeded, credit the wallet through post()
  async topUp(user: AuthUser, dto: TopUpDto) {
    const charge = await this.gateway.charge({
      amount: dto.amount,
      method: dto.method,
      description: 'Hamraah wallet top-up',
      cardNumber: dto.cardNumber,
      mobileNumber: dto.mobileNumber,
    });
    if (!charge.success) {
      throw new PaymentRequiredException(
        `Top-up failed: ${charge.reason}. No money was added (reference ${charge.reference}).`,
      );
    }

    const row = await this.post({
      userId: user.id,
      type: WalletTransactionType.CREDIT,
      amount: dto.amount,
      reason: `Top-up via ${charge.label} (${charge.reference})`,
    });
    const message = `${formatPkr(dto.amount)} added. New balance ${formatPkr(row.balanceAfter)}.`;
    await this.notifications.notify([user.id], {
      type: NotificationType.WALLET,
      title: 'Wallet topped up',
      body: message,
      data: { walletTransactionId: row.id },
    });
    return {
      message,
      balance: row.balanceAfter,
      transaction: toWalletTransactionView(row),
    };
  }
}
