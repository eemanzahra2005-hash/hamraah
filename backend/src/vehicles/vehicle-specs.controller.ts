// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { QueryVehicleSpecsDto } from './dto/query-vehicle-specs.dto';
import { VehiclesService } from './vehicles.service';

// @Public() on the class: the catalogue is open (no token needed)
@ApiTags('Vehicle Specs')
@Public()
@Controller('vehicle-specs')
export class VehicleSpecsController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  // GET /api/vehicle-specs          -> all models
  // GET /api/vehicle-specs?type=BIKE -> only bikes
  // Public: used by the "add your vehicle" screen
  @Get()
  findAll(@Query() query: QueryVehicleSpecsDto) {
    return this.vehiclesService.findSpecs(query.type);
  }
}
