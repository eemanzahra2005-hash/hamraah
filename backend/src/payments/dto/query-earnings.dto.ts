// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';
import { type Period, PERIODS } from '../../common/period';
import { toLowerCase } from '../../common/validation';

// GET /api/providers/me/earnings?period=today|week|month (also partners)
export class QueryEarningsDto {
  @ApiPropertyOptional({
    enum: PERIODS,
    default: 'today',
    description:
      'today = since midnight (Pakistan time), week = last 7 days, month = last 30 days',
  })
  @IsOptional()
  @Transform(toLowerCase)
  @IsIn(PERIODS, { message: `period must be one of: ${PERIODS.join(', ')}` })
  period: Period = 'today';
}
