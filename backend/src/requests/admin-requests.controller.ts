// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { QueryAdminRequestsDto } from './dto/query-requests.dto';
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

  @Get(':id')
  @ApiOperation({
    summary: 'ADMIN: one request with its full timeline and every offer',
  })
  @ApiNotFoundResponse({ description: 'Request not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.requestsService.findOneForAdmin(id);
  }
}
