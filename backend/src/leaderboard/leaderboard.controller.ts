// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { QueryLeaderboardDto } from './dto/query-leaderboard.dto';
import { LeaderboardService } from './leaderboard.service';

// Day 5: rankings and badges. The leaderboard is public (a customer can
// see who the best rescuers are before booking); badges/me needs a login.
@ApiTags('Leaderboard')
@Controller()
export class LeaderboardController {
  constructor(private readonly leaderboardService: LeaderboardService) {}

  @Public()
  @Get('leaderboard')
  @ApiOperation({
    summary:
      'Public: top providers by score (40% completed jobs, 40% rating, 20% arrival vs ETA) with the weekly badges',
  })
  getLeaderboard(@Query() query: QueryLeaderboardDto) {
    return this.leaderboardService.getLeaderboard(query);
  }

  @Roles(Role.PROVIDER)
  @RequireApproved()
  @ApiBearerAuth()
  @Get('providers/me/badges')
  @ApiOperation({
    summary:
      'PROVIDER (approved): my badges this week, my rank, and who holds each badge',
  })
  getMyBadges(@CurrentUser('id') userId: string) {
    return this.leaderboardService.getMyBadges(userId);
  }
}
