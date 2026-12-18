// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  ReceiptCheckStatus,
  RequestStatus,
  ServiceCode,
} from '../../common/enums';
import { toUpperCase, trim } from '../../common/validation';

// GET /api/requests/my?status=&search=&page=&limit= (also /partners/me/requests).
// page and limit come from PaginationQueryDto (inheritance).
export class QueryRequestsDto extends PaginationQueryDto {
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
  @ApiPropertyOptional({
    example: 'Blue Area',
    maxLength: 60,
    description: 'Part of the service, address, plate, make or model',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  search?: string;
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
