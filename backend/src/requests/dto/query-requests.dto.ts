// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { SortedPaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  ReceiptCheckStatus,
  RequestStatus,
  ServiceCode,
} from '../../common/enums';
import { toUpperCase, trim } from '../../common/validation';

// UI round "professional tables": the columns a request list can be sorted
// by (?sort=price&order=asc). RequestsService maps each name to its SQL.
export const REQUEST_SORTS = [
  'createdAt',
  'status',
  'price',
  'service',
  'customer',
  'provider',
] as const;
export type RequestSort = (typeof REQUEST_SORTS)[number];

// GET /api/requests/my?status=&search=&page=&limit= (also /partners/me/requests).
// page and limit come from PaginationQueryDto, order from
// SortedPaginationQueryDto (inheritance).
export class QueryRequestsDto extends SortedPaginationQueryDto {
  @ApiPropertyOptional({ enum: RequestStatus })
  @IsOptional()
  @Transform(toUpperCase)
  @IsEnum(RequestStatus, {
    message: `status must be one of: ${Object.values(RequestStatus).join(', ')}`,
  })
  status?: RequestStatus;

  // Day 8: the search box of the customer's request history. Matches the
  // service name, the address, the plate number, the make or the model.
  // Sent as a query PARAMETER (:search), never glued into the SQL.
  // UI round: also the customer's or provider's name, and the short
  // request number shown everywhere ("#1B9D6BCD" or "1b9d6bcd")
  @ApiPropertyOptional({
    example: 'Blue Area',
    maxLength: 60,
    description:
      'Part of the service, address, plate, make, model, customer or provider name, or the start of the request id (#1B9D6BCD)',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  search?: string;

  // UI round: which column the list is sorted by (newest first by default)
  @ApiPropertyOptional({ enum: REQUEST_SORTS, default: 'createdAt' })
  @IsOptional()
  @IsIn(REQUEST_SORTS, {
    message: `sort must be one of: ${REQUEST_SORTS.join(', ')}`,
  })
  sort?: RequestSort;
}

// Day 11: the filters of a JOB list: the service and a date range.
// Shared by GET /api/providers/me/jobs (Day 10: its page sent ?service= and
// got 400, because QueryRequestsDto did not list it; forbidNonWhitelisted),
// GET /api/partners/me/requests (Day 11 partner jobs page) and the admin.
// Inheritance: QueryRequestsDto -> QueryJobsDto -> QueryAdminRequestsDto.
export class QueryJobsDto extends QueryRequestsDto {
  @ApiPropertyOptional({ enum: ServiceCode })
  @IsOptional()
  @Transform(toUpperCase)
  @IsEnum(ServiceCode, {
    message: `service must be one of: ${Object.values(ServiceCode).join(', ')}`,
  })
  service?: ServiceCode;

  @ApiPropertyOptional({
    example: '2026-12-01',
    description:
      'Created on or after this date (ISO 8601: 2026-12-01 or 2026-12-01T10:00:00Z)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'from must be a date like 2026-12-01' })
  from?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description:
      'Created on or before this date (a date without a time includes the whole day)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'to must be a date like 2026-12-31' })
  to?: string;
}

// GET /api/admin/requests?status=&service=&from=&to=&receipt=&page=&limit=
export class QueryAdminRequestsDto extends QueryJobsDto {
  // Day 5: fuel receipt check result (MISMATCH = needs a look)
  @ApiPropertyOptional({
    enum: ReceiptCheckStatus,
    description: 'FUEL requests whose receipt check has this result',
  })
  @IsOptional()
  @Transform(toUpperCase)
  @IsEnum(ReceiptCheckStatus, {
    message: `receipt must be one of: ${Object.values(ReceiptCheckStatus).join(', ')}`,
  })
  receipt?: ReceiptCheckStatus;
}
