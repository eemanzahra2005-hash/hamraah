// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmergencyContactsModule } from '../emergency-contacts/emergency-contacts.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { SosAlert } from './entities/sos-alert.entity';
import { AdminSosController, SosController } from './sos.controller';
import { SosService } from './sos.service';

// Day 6: SOS. It REUSES three earlier modules through their exports:
// emergency contacts (Day 2), notifications + Socket.io (Day 5) and the
// service_requests table (Day 4, read only).
@Module({
  imports: [
    TypeOrmModule.forFeature([SosAlert, ServiceRequest]),
    EmergencyContactsModule, // EmergencyContactsService.findMine()
    NotificationsModule, // LiveUpdatesService.sosRaised() / sosResolved()
  ],
  controllers: [SosController, AdminSosController],
  providers: [SosService],
})
export class SosModule {}
