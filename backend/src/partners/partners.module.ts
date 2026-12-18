// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ServiceTypesModule } from '../service-types/service-types.module';
import { UploadsModule } from '../uploads/uploads.module';
import { Partner } from './entities/partner.entity';
import { PartnersController } from './partners.controller';
import { PartnersService } from './partners.service';

@Module({
  imports: [
    // ProviderProfile is registered here too ("my providers"), instead of
    // importing ProvidersModule, which itself imports PartnersModule.
    // That avoids a circular dependency between the two modules.
    TypeOrmModule.forFeature([Partner, ProviderProfile]),
    UploadsModule,
    ServiceTypesModule, // Day 11: the services a business offers
  ],
  controllers: [PartnersController],
  providers: [PartnersService],
  // Exported for AuthModule (registration), ProvidersModule (fuel rule)
  // and the global ApprovedGuard
  exports: [PartnersService],
})
export class PartnersModule {}
