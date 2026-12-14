// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeoModule } from '../geo/geo.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PartnersModule } from '../partners/partners.module';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { ServiceTypesModule } from '../service-types/service-types.module';
import { UploadsModule } from '../uploads/uploads.module';
import { ProviderProfile } from './entities/provider-profile.entity';
import { ProvidersController } from './providers.controller';
import { ProvidersService } from './providers.service';

@Module({
  imports: [
    // ServiceRequest is registered here too (Day 4: no going offline during
    // a job) instead of importing RequestsModule, which imports this module.
    TypeOrmModule.forFeature([ProviderProfile, ServiceRequest]),
    PartnersModule, // PartnersService: is the pump / workshop approved?
    ServiceTypesModule, // ServiceTypesService: service codes -> rows
    GeoModule, // GeoService: Haversine distance for /nearby
    UploadsModule, // UploadsService: save the CNIC / licence
    NotificationsModule, // Day 5: LiveUpdatesService (location broadcast)
  ],
  controllers: [ProvidersController],
  providers: [ProvidersService],
  // Exported for AuthModule (registration) and the global ApprovedGuard
  exports: [ProvidersService],
})
export class ProvidersModule {}
