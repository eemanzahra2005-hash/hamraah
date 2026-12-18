// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SettingsService } from './settings.service';

// Day 11: the admin's "Pricing & settings" page. The settings table existed
// since Day 1 (the pricing strategy reads it on EVERY quote), but there was
// no route to change it. @Roles on the class: ADMIN only (403 otherwise).
@ApiTags('Admin')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Not an ADMIN' })
@Roles(Role.ADMIN)
@Controller('admin/settings')
export class AdminSettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @ApiOperation({
    summary:
      'ADMIN: every pricing setting (fuel prices, fees, night hours, commission) with its allowed range',
  })
  findAll() {
    return this.settingsService.findAllForAdmin();
  }

  @Patch()
  @ApiOperation({
    summary:
      'ADMIN: change settings (all or nothing). The next quote uses the new values at once.',
  })
  @ApiBadRequestResponse({ description: 'A value outside its range' })
  update(@Body() dto: UpdateSettingsDto) {
    return this.settingsService.updateMany(dto.values);
  }
}
