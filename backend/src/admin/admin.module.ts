// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Partner } from '../partners/entities/partner.entity';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { User } from '../users/entities/user.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  // Repositories for the three tables the admin dashboard reads and updates
  imports: [TypeOrmModule.forFeature([User, Partner, ProviderProfile])],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
