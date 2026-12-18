// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GeoModule } from '../geo/geo.module';
import { HaversineRoutingService } from './haversine-routing.service';
import { OsrmRoutingService } from './osrm-routing.service';
import {
  DEFAULT_ROUTING_PROVIDER,
  ROUTING_PROVIDERS,
  ROUTING_SERVICE,
} from './routing.constants';
import { RoutingService } from './routing-service.interface';

// Picks the implementation from the ROUTING_PROVIDER value in .env.
// A wrong value stops the app at startup with a clear message ("fail fast"),
// instead of silently using the wrong routing later.
export function chooseRoutingService(
  value: string | undefined,
  osrm: OsrmRoutingService,
  haversine: HaversineRoutingService,
): RoutingService {
  const name = (value ?? DEFAULT_ROUTING_PROVIDER).trim().toLowerCase();
  if (name === 'osrm') return osrm;
  if (name === 'haversine') return haversine;
  throw new Error(
    `ROUTING_PROVIDER must be ${ROUTING_PROVIDERS.join(' or ')}, not "${value}"`,
  );
}

// Day 4: a FACTORY provider (useFactory). Nest first creates the injected
// dependencies (inject: [...]) and passes them to useFactory in the same
// order; whatever the factory returns becomes the value of ROUTING_SERVICE.
@Module({
  imports: [GeoModule], // GeoService: Haversine distance
  providers: [
    HaversineRoutingService,
    OsrmRoutingService,
    {
      provide: ROUTING_SERVICE,
      inject: [ConfigService, OsrmRoutingService, HaversineRoutingService],
      useFactory: (
        config: ConfigService,
        osrm: OsrmRoutingService,
        haversine: HaversineRoutingService,
      ): RoutingService => {
        const value = config.get<string>('ROUTING_PROVIDER');
        const service = chooseRoutingService(value, osrm, haversine);
        Logger.log(
          service === osrm
            ? 'Road distances from OSRM (Haversine x 1.3 if OSRM fails)'
            : 'Road distances estimated offline (Haversine x 1.3, 30 km/h)',
          'RoutingModule',
        );
        return service;
      },
    },
  ],
  // Day 9: HaversineRoutingService too. Live tracking needs a quick,
  // OFFLINE remaining-distance estimate on every location update (every
  // few seconds); asking OSRM that often would break its fair-use limit.
  exports: [ROUTING_SERVICE, HaversineRoutingService],
})
export class RoutingModule {}
