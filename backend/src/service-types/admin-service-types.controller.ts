// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  Patch,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, ServiceCode } from '../common/enums';
import { UpdateServiceTypeDto } from './dto/update-service-type.dto';
import { ServiceTypesService } from './service-types.service';

// Day 11: the service base prices on the admin's "Pricing & settings" page.
// ADMIN only (@Roles on the class).
@ApiTags('Admin')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Not an ADMIN' })
@Roles(Role.ADMIN)
@Controller('admin/service-types')
export class AdminServiceTypesController {
  constructor(private readonly serviceTypesService: ServiceTypesService) {}

  @Get()
  @ApiOperation({
    summary: 'ADMIN: all 5 services with their base fee and per-km rate',
  })
  findAll() {
    return this.serviceTypesService.findAll();
  }

  // ParseEnumPipe: the :code in the URL must be one of the ServiceCode
  // values ("fuel" or "PIZZA" -> 400), checked before the method runs
  @Patch(':code')
  @ApiParam({ name: 'code', enum: ServiceCode })
  @ApiOperation({
    summary:
      'ADMIN: change a base fee and/or per-km rate (used by the next quote)',
  })
  @ApiBadRequestResponse({ description: 'Unknown code, or nothing to change' })
  update(
    @Param('code', new ParseEnumPipe(ServiceCode)) code: ServiceCode,
    @Body() dto: UpdateServiceTypeDto,
  ) {
    return this.serviceTypesService.updatePrices(code, dto);
  }
}
