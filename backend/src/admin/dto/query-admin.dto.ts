// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ServiceCode, VerificationStatus } from '../../common/enums';
import { toBoolean, toUpperCase } from '../../common/validation';

// GET /api/admin/partners?status=PENDING&page=1&limit=10
// Inherits page and limit from PaginationQueryDto.
export class QueryAdminPartnersDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: VerificationStatus,
    description: 'PENDING = waiting for a decision',
  })
  @IsOptional()
  @Transform(toUpperCase)
  @IsEnum(VerificationStatus, {
    message: 'status must be PENDING, APPROVED or REJECTED',
  })
  status?: VerificationStatus;
}

// GET /api/admin/providers?status=PENDING&service=FUEL&flagged=true&page=1&limit=10
// Same filters as for partners, plus the service the provider offers and
// (Day 5) the low-rating flag.
export class QueryAdminProvidersDto extends QueryAdminPartnersDto {
  @ApiPropertyOptional({
    enum: ServiceCode,
    description: 'Only providers who offer this service',
  })
  @IsOptional()
  @Transform(toUpperCase)
  @IsEnum(ServiceCode, {
    message: `service must be one of: ${Object.values(ServiceCode).join(', ')}`,
  })
  service?: ServiceCode;

  // Day 5: true = only providers flagged for a low rating
  // (average below 3.0 after at least 5 reviews)
  @ApiPropertyOptional({
    type: Boolean,
    description: 'true = only providers flagged for a low rating',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean({ message: 'flagged must be true or false' })
  flagged?: boolean;
}
