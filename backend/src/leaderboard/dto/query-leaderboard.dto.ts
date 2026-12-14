// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { ServiceCode } from '../../common/enums';
import { toLowerCase, toUpperCase } from '../../common/validation';

export const LEADERBOARD_PERIODS = ['week', 'month'] as const;
export type LeaderboardPeriod = (typeof LEADERBOARD_PERIODS)[number];

// ?period=week|month&service=FUEL (both optional)
export class QueryLeaderboardDto {
  @ApiPropertyOptional({ enum: LEADERBOARD_PERIODS, default: 'week' })
  @IsOptional()
  @Transform(toLowerCase)
  @IsIn(LEADERBOARD_PERIODS, { message: 'period must be week or month' })
  period: LeaderboardPeriod = 'week';

  @ApiPropertyOptional({
    enum: ServiceCode,
    description: 'Only jobs of this service (leave empty for all services)',
  })
  @IsOptional()
  @Transform(toUpperCase)
  @IsEnum(ServiceCode)
  service?: ServiceCode;
}
