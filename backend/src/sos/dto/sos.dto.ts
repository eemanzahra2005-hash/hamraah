// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { SosStatus } from '../../common/enums';
import { toUpperCase, trim } from '../../common/validation';
import { LocationDto } from '../../geo/location.dto';

// POST /api/sos. EXTENDS LocationDto (Day 3): lat and lng must be JSON
// numbers inside Islamabad/Rawalpindi, with the same messages everywhere.
export class CreateSosDto extends LocationDto {
  @ApiPropertyOptional({
    description:
      'The request this SOS is about. Leave it out: your active request (if any) is used.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('all', { message: 'requestId must be a request id (UUID)' })
  requestId?: string;

  @ApiPropertyOptional({
    example: 'Car hit a pole near the Kashmir Highway exit, my son is hurt',
    maxLength: 500,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  message?: string;
}

// GET /api/admin/sos?status=OPEN&page=1&limit=10
export class QuerySosDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: SosStatus,
    description: 'OPEN = still needs attention',
  })
  @IsOptional()
  @Transform(toUpperCase)
  @IsEnum(SosStatus, { message: 'status must be OPEN or RESOLVED' })
  status?: SosStatus;
}

// PATCH /api/admin/sos/:id/resolve (the body may be empty)
export class ResolveSosDto {
  @ApiPropertyOptional({
    example: 'Called the customer; Rescue 1122 reached the spot',
    maxLength: 500,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  note?: string;
}
