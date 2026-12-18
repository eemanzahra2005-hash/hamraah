// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { toBoolean } from '../../common/validation';

// Day 11: GET /api/admin/reviews?rating=1&flagged=true&page=&limit=
export class QueryAdminReviewsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 5,
    description: 'Only this many stars',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'true = only reviews of providers flagged for a low rating',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean({ message: 'flagged must be true or false' })
  flagged?: boolean;
}
