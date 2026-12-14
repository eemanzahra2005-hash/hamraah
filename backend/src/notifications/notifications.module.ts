// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Partner } from '../partners/entities/partner.entity';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { RequestOffer } from '../requests/entities/request-offer.entity';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { User } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { Notification } from './entities/notification.entity';
import { LiveUpdatesService } from './live-updates.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { RealtimeGateway } from './realtime.gateway';

// Day 5: notifications (database) + live updates (Socket.io gateway).
// This module imports NO feature module except UsersModule, so Requests,
// Providers, Payments, Reviews and Receipts can all import it without a
// circular dependency. The repositories it reads are registered here
// (forFeature) instead of importing the modules that own them.
// A gateway is a provider: Nest finds @WebSocketGateway() and starts it.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Notification,
      User,
      ServiceRequest,
      RequestOffer,
      ProviderProfile,
      Partner,
    ]),
    UsersModule, // UsersService: the JWT check on connect
  ],
  controllers: [NotificationsController],
  providers: [RealtimeGateway, NotificationsService, LiveUpdatesService],
  exports: [NotificationsService, LiveUpdatesService],
})
export class NotificationsModule {}
