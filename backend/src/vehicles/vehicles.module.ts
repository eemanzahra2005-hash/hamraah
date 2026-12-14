// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleSpec } from './entities/vehicle-spec.entity';
import { VehicleSpecsController } from './vehicle-specs.controller';
import { VehiclesController } from './vehicles.controller';
import { VehiclesService } from './vehicles.service';

@Module({
  imports: [TypeOrmModule.forFeature([VehicleSpec, Vehicle])],
  // VehicleSpecsController = public catalogue, VehiclesController = my vehicles
  controllers: [VehicleSpecsController, VehiclesController],
  providers: [VehiclesService],
  exports: [VehiclesService],
})
export class VehiclesModule {}
