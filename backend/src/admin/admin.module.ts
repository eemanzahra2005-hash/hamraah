// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Partner } from '../partners/entities/partner.entity';
import { PaymentsModule } from '../payments/payments.module';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { User } from '../users/entities/user.entity';
import { AdminController } from './admin.controller';
import { SosAlert } from '../sos/entities/sos-alert.entity';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminService } from './admin.service';

@Module({
  imports: [
    // Repositories for the tables the admin dashboard reads and updates
    // (Day 5: service_requests for the fuel receipt counts)
    // Day 11: + sos_alerts for the open SOS count on the dashboard
    TypeOrmModule.forFeature([
      User,
      Partner,
      ProviderProfile,
      ServiceRequest,
      SosAlert,
    ]),
    PaymentsModule, // Day 5: EarningsService.revenue() for /admin/stats
  ],
  controllers: [AdminController],
  providers: [AdminService, AdminDashboardService], // Day 11: + dashboard
})
export class AdminModule {}
