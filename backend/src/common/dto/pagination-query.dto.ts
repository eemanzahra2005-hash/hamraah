// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { toLowerCase } from '../validation';

// Reusable ?page=&limit= query DTO. Other list DTOs extend it.
// Query strings always arrive as text ("2"), so @Type(() => Number)
// converts them to numbers before @IsInt / @Min / @Max run.
export class PaginationQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ example: 10, default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100) // never send thousands of rows in one response
  limit: number = 10;
}

// UI round "professional tables": ?order=asc|desc for a list that can be
// sorted by clicking a column header. The SORT key itself (?sort=price) is
// declared by each child DTO with its OWN whitelist (@IsIn), because every
// list has other columns. A whitelist matters: the value ends up in ORDER
// BY, and ORDER BY cannot use a bound parameter, so only known names may
// ever reach the SQL (no SQL injection through ?sort=).
export const SORT_ORDERS = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export class SortedPaginationQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @IsOptional()
  @Transform(toLowerCase) // ?order=ASC works too
  @IsIn(SORT_ORDERS, { message: 'order must be asc or desc' })
  order?: SortOrder;
}

// Shape of every paginated response: the rows plus page information.
// UI round: most lists also send `counts`, the number of rows per value of
// their main filter (status, role, rating...) for the SAME search and other
// filters, so the filter chips can show "Searching 3 · Completed 41".
export interface Paginated<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
  counts?: Record<string, number>;
}
