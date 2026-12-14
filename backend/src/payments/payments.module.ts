// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications/notifications.module';
import { PartnersModule } from '../partners/partners.module';
import { ProvidersModule } from '../providers/providers.module';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { SettingsModule } from '../settings/settings.module';
import { EarningsController } from './earnings.controller';
import { EarningsService } from './earnings.service';
import { Earning } from './entities/earning.entity';
import { Payment } from './entities/payment.entity';
import { Wallet } from './entities/wallet.entity';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { PAYMENT_GATEWAY } from './gateway/payment-gateway.constants';
import { SimulatedGateway } from './gateway/simulated.gateway';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';

// Day 5: payments, the wallet, earnings and commission.
// RequestsModule IMPORTS this module (refund on cancel, fuel rules), so
// this module must not import RequestsModule (circular). It registers the
// ServiceRequest repository itself instead, the Day 3/4 pattern.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Payment,
      Wallet,
      WalletTransaction,
      Earning,
      ServiceRequest,
    ]),
    SettingsModule, // PLATFORM_COMMISSION_PERCENT
    ProvidersModule, // "my provider profile"
    PartnersModule, // "my business"
    NotificationsModule, // live updates + notifications
  ],
  controllers: [PaymentsController, WalletController, EarningsController],
  providers: [
    // Custom provider with an injection token (interface -> class).
    // A real JazzCash / card gateway later = change this one line.
    { provide: PAYMENT_GATEWAY, useClass: SimulatedGateway },
    WalletService,
    EarningsService,
    PaymentsService,
  ],
  exports: [PaymentsService, WalletService, EarningsService],
})
export class PaymentsModule {}
