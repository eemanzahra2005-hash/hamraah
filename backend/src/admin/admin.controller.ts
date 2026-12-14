// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../common/enums';
import { AdminService } from './admin.service';
import {
  QueryAdminPartnersDto,
  QueryAdminProvidersDto,
} from './dto/query-admin.dto';
import { VerifyDto } from './dto/verify.dto';

// @Roles(Role.ADMIN) on the CLASS: every route here is for admins only (403 otherwise)
@ApiTags('Admin')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Not an ADMIN' })
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('partners')
  @ApiOperation({
    summary: 'ADMIN: petrol pumps and workshops, filter by status',
  })
  findPartners(@Query() query: QueryAdminPartnersDto) {
    return this.adminService.findPartners(query);
  }

  @Get('providers')
  @ApiOperation({ summary: 'ADMIN: providers, filter by status and service' })
  findProviders(@Query() query: QueryAdminProvidersDto) {
    return this.adminService.findProviders(query);
  }

  // :id is the PARTNER id (from GET /api/admin/partners), not the owner's user id
  @Patch('partners/:id/verify')
  @ApiOperation({
    summary: 'ADMIN: approve or reject a petrol pump / workshop',
  })
  @ApiBadRequestResponse({
    description: 'Bad status, or REJECTED without a reason',
  })
  @ApiNotFoundResponse({ description: 'Partner not found' })
  verifyPartner(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyDto,
  ) {
    return this.adminService.verifyPartner(admin, id, dto);
  }

  // :id is the PROVIDER PROFILE id (from GET /api/admin/providers)
  @Patch('providers/:id/verify')
  @ApiOperation({ summary: 'ADMIN: approve or reject a provider' })
  @ApiBadRequestResponse({
    description:
      'REJECTED without a reason, or a fuel rider whose pump is not approved',
  })
  @ApiNotFoundResponse({ description: 'Provider not found' })
  verifyProvider(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyDto,
  ) {
    return this.adminService.verifyProvider(admin, id, dto);
  }

  @Get('stats')
  @ApiOperation({
    summary: 'ADMIN: users per role, pending approvals, providers online',
  })
  getStats() {
    return this.adminService.getStats();
  }
}
