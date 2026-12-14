// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Partner } from '../partners/entities/partner.entity';
import { PaymentsModule } from '../payments/payments.module';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { User } from '../users/entities/user.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    // Repositories for the tables the admin dashboard reads and updates
    // (Day 5: service_requests for the fuel receipt counts)
    TypeOrmModule.forFeature([User, Partner, ProviderProfile, ServiceRequest]),
    PaymentsModule, // Day 5: EarningsService.revenue() for /admin/stats
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
