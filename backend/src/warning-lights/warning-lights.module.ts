// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from '../ai/ai.module';
import { WarningScan } from './entities/warning-scan.entity';
import { HttpMlService } from './http-ml.service';
import { ML_SERVICE } from './ml.constants';
import type { MlService } from './ml-service.interface';
import { UnavailableMlService } from './unavailable-ml.service';
import { WarningLightCatalogue } from './warning-light-catalogue';
import { WarningLightsController } from './warning-lights.controller';
import { WarningLightsService } from './warning-lights.service';

// The HTTP client only when a URL is configured; otherwise the fallback
export function chooseMlService(
  url: string | undefined,
  http: HttpMlService,
  unavailable: UnavailableMlService,
): MlService {
  return url?.trim() ? http : unavailable;
}

// Day 12: the dashboard warning-light detector.
// ML_SERVICE is a FACTORY provider (like AI_PROVIDER on Day 6): Nest creates
// the classes in "inject" first, useFactory picks one, and that object
// becomes the value of the token.
@Module({
  imports: [
    TypeOrmModule.forFeature([WarningScan]),
    AiModule, // exports AI_PROVIDER: the short explanation of a scan
  ],
  controllers: [WarningLightsController],
  providers: [
    WarningLightCatalogue,
    UnavailableMlService,
    HttpMlService, // gets UnavailableMlService injected as its fallback
    {
      provide: ML_SERVICE,
      inject: [ConfigService, HttpMlService, UnavailableMlService],
      useFactory: (
        config: ConfigService,
        http: HttpMlService,
        unavailable: UnavailableMlService,
      ): MlService => {
        const url = config.get<string>('ML_SERVICE_URL');
        const service = chooseMlService(url, http, unavailable);
        Logger.log(
          service === http
            ? `Warning lights: ML service at ${url?.trim()}`
            : 'Warning lights: detector unavailable (no ML_SERVICE_URL)',
          'WarningLightsModule',
        );
        return service;
      },
    },
    WarningLightsService,
  ],
})
export class WarningLightsModule {}
