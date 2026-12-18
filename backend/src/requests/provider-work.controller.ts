// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { QueryJobsDto } from './dto/query-requests.dto';
import { ProviderJobsService } from './provider-jobs.service';
import { RequestsService } from './requests.service';

// Day 10: the provider portal's job history and dashboard numbers.
// The URLs belong with the provider routes (/providers/me/...), but the data
// lives in RequestsModule, so this controller is here: the same pattern as
// PartnerRequestsController (Day 4). ProvidersModule cannot import
// RequestsModule (that would be a circular import).
// @Roles and @RequireApproved on the CLASS apply to every route in it.
@ApiTags('Providers')
@ApiBearerAuth()
@Roles(Role.PROVIDER)
@RequireApproved()
@Controller('providers/me')
export class ProviderWorkController {
  constructor(
    private readonly requestsService: RequestsService,
    private readonly providerJobs: ProviderJobsService,
  ) {}

  @Get('jobs')
  @ApiOperation({
    summary:
      'PROVIDER (approved): the jobs assigned to me, newest first (status filter, search, paginated)',
  })
  @ApiForbiddenResponse({ description: 'Not a provider, or not approved yet' })
  findMyJobs(
    @CurrentUser('id') userId: string,
    @Query() query: QueryJobsDto, // Day 11: + service, from, to
  ) {
    return this.requestsService.findForProvider(userId, query);
  }

  @Get('stats')
  @ApiOperation({
    summary:
      'PROVIDER (approved): acceptance rate (30 days), jobs completed today, rating and my running job',
  })
  @ApiForbiddenResponse({ description: 'Not a provider, or not approved yet' })
  stats(@CurrentUser('id') userId: string) {
    return this.providerJobs.stats(userId);
  }
}
