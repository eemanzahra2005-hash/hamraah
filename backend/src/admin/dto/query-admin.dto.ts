// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ServiceCode, VerificationStatus } from '../../common/enums';
import { toUpperCase } from '../../common/validation';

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

// GET /api/admin/providers?status=PENDING&service=FUEL&page=1&limit=10
// Same filters as for partners, plus the service the provider offers.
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
}
