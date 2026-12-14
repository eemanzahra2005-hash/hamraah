// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { QueryEarningsDto } from './dto/query-earnings.dto';
import { EarningsService } from './earnings.service';

// Day 5: earnings. The URLs belong with the provider and partner routes,
// but the data lives in PaymentsModule, so this controller has no prefix
// and gives the full paths (several controllers may share a prefix, as
// PartnerRequestsController did on Day 4).
@ApiTags('Earnings')
@ApiBearerAuth()
@RequireApproved()
@Controller()
export class EarningsController {
  constructor(private readonly earningsService: EarningsService) {}

  @Roles(Role.PROVIDER)
  @Get('providers/me/earnings')
  @ApiOperation({
    summary:
      'PROVIDER (approved): my net earnings after the platform commission (today, week, month)',
  })
  forProvider(
    @CurrentUser('id') userId: string,
    @Query() query: QueryEarningsDto,
  ) {
    return this.earningsService.forProvider(userId, query.period);
  }

  @Roles(Role.PARTNER)
  @Get('partners/me/earnings')
  @ApiOperation({
    summary:
      'PARTNER (approved): my riders / mechanics, their earnings, and the fuel sold through them',
  })
  forPartner(
    @CurrentUser('id') userId: string,
    @Query() query: QueryEarningsDto,
  ) {
    return this.earningsService.forPartner(userId, query.period);
  }
}
