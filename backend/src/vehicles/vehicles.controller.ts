// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { VehiclesService } from './vehicles.service';

// @Roles on the CLASS applies to every route here: only customers have vehicles.
@ApiTags('Vehicles')
@ApiBearerAuth()
@Roles(Role.CUSTOMER)
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get('my')
  @ApiOperation({ summary: 'My vehicles, with their catalogue spec' })
  findMine(@CurrentUser('id') userId: string) {
    return this.vehiclesService.findMine(userId);
  }

  @Post()
  @ApiOperation({ summary: 'Add a vehicle' })
  @ApiNotFoundResponse({ description: 'specId is not in the catalogue' })
  @ApiConflictResponse({ description: 'Plate number already registered' })
  create(@CurrentUser('id') userId: string, @Body() dto: CreateVehicleDto) {
    return this.vehiclesService.create(userId, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update one of my vehicles' })
  @ApiForbiddenResponse({ description: 'The vehicle belongs to someone else' })
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVehicleDto,
  ) {
    return this.vehiclesService.update(userId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete one of my vehicles' })
  @ApiForbiddenResponse({ description: 'The vehicle belongs to someone else' })
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.vehiclesService.remove(userId, id);
  }
}
