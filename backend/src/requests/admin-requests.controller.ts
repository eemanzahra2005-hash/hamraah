// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../common/enums';
import { QueryAdminRequestsDto } from './dto/query-requests.dto';
import { CancelRequestDto } from './dto/request-actions.dto';
import { RequestsService } from './requests.service';

// Day 4: the admin's view of every request (tag "Admin" in Swagger, next
// to the Day 3 admin routes). @Roles on the class: ADMIN only.
@ApiTags('Admin')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Not an ADMIN' })
@Roles(Role.ADMIN)
@Controller('admin/requests')
export class AdminRequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Get()
  @ApiOperation({
    summary:
      'ADMIN: all requests, filter by status, service and date (from / to)',
  })
  findAll(@Query() query: QueryAdminRequestsDto) {
    return this.requestsService.findForAdmin(query);
  }

  // Day 11: declared BEFORE ':id'. Nest tries the routes in order, so
  // "live" would otherwise reach ':id' and ParseUUIDPipe would answer 400.
  @Get('live')
  @ApiOperation({
    summary:
      'ADMIN: every open request with the customer point and the live provider point (admin map)',
  })
  findLive() {
    return this.requestsService.findLiveForAdmin();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'ADMIN: one request with its full timeline and every offer',
  })
  @ApiNotFoundResponse({ description: 'Request not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.requestsService.findOneForAdmin(id);
  }

  // Day 11: cancel a STUCK request (no fee for the customer; paid fuel is
  // refunded to the wallet). Same DTO as the customer's cancel: a reason is
  // required, and it is shown in the timeline as "Cancelled by Hamraah support".
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'ADMIN: cancel a stuck request until the work starts (reason required, no fee)',
  })
  @ApiNotFoundResponse({ description: 'Request not found' })
  @ApiConflictResponse({
    description: 'IN_PROGRESS, COMPLETED or already CANCELLED',
  })
  cancel(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelRequestDto,
  ) {
    return this.requestsService.cancelByAdmin(admin, id, dto.reason);
  }
}
