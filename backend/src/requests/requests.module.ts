// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeoModule } from '../geo/geo.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PartnersModule } from '../partners/partners.module';
import { PaymentsModule } from '../payments/payments.module';
import { PricingModule } from '../pricing/pricing.module';
import { ProvidersModule } from '../providers/providers.module';
import { RoutingModule } from '../routing/routing.module';
import { ServiceTypesModule } from '../service-types/service-types.module';
import { SettingsModule } from '../settings/settings.module';
import { UsersModule } from '../users/users.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { AdminRequestsController } from './admin-requests.controller';
import { DemoSimulationService } from './demo-simulation.service';
import { DispatchService } from './dispatch.service';
import { RequestOffer } from './entities/request-offer.entity';
import { RequestStatusHistory } from './entities/request-status-history.entity';
import { ServiceRequest } from './entities/service-request.entity';
import { LiveTrackingController } from './live-tracking.controller';
import { LiveTrackingService } from './live-tracking.service';
import { PartnerRequestsController } from './partner-requests.controller';
import { ProviderJobsService } from './provider-jobs.service';
import { ProviderWorkController } from './provider-work.controller';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';
import { TrackingController } from './tracking.controller';
import { TrackingService } from './tracking.service';

// Day 4: the core flow (quote -> book -> dispatch -> job -> done).
// Every import below is a module whose EXPORTED service we inject.
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ServiceRequest,
      RequestStatusHistory,
      RequestOffer,
    ]),
    PricingModule, // PRICING_STRATEGY (injection token, useClass)
    // ROUTING_SERVICE (injection token, useFactory) and, Day 9, the offline
    // HaversineRoutingService for quick live-tracking estimates
    RoutingModule,
    GeoModule, // GeoService: 15 km straight-line filter
    ProvidersModule, // who is online / approved, my provider profile
    PartnersModule, // my business (partner list, access check)
    VehiclesModule, // is this vehicle mine?
    ServiceTypesModule, // fees of the service
    UsersModule, // the customer's city
    SettingsModule, // CANCELLATION_FEE, Day 10: commission on job offers
    PaymentsModule, // Day 5: refunds on cancel, fuel paid before leaving the pump
    NotificationsModule, // Day 5: live updates and notifications
  ],
  controllers: [
    RequestsController, // /api/requests/...
    LiveTrackingController, // Day 9: /api/requests/:id/location, route, demo
    TrackingController, // /api/track/:shareToken (public)
    PartnerRequestsController, // /api/partners/me/requests
    ProviderWorkController, // Day 10: /api/providers/me/jobs and /stats
    AdminRequestsController, // /api/admin/requests
  ],
  providers: [
    RequestsService,
    ProviderJobsService,
    DispatchService,
    TrackingService,
    LiveTrackingService, // Day 9: save + broadcast positions, route, ETA
    DemoSimulationService, // Day 9: drive the provider for a demo
  ],
  exports: [RequestsService],
})
export class RequestsModule {}
