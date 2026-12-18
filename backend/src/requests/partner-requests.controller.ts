// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { QueryJobsDto } from './dto/query-requests.dto';
import { RequestsService } from './requests.service';

// Day 4: GET /api/partners/me/requests. The URL belongs with the partner
// routes, but the controller lives in RequestsModule: PartnersModule cannot
// import RequestsModule (RequestsModule -> ProvidersModule -> PartnersModule
// would be a circular import). Several controllers may share a URL prefix.
@ApiTags('Partners')
@ApiBearerAuth()
@Roles(Role.PARTNER)
@RequireApproved()
@Controller('partners/me/requests')
export class PartnerRequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Get()
  @ApiOperation({
    summary: 'PARTNER (approved): requests handled by my riders / mechanics',
  })
  findMine(
    @CurrentUser('id') userId: string,
    @Query() query: QueryJobsDto, // Day 11: + service, from, to
  ) {
    return this.requestsService.findForPartner(userId, query);
  }
}
