// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Role } from '../../common/enums';
import { toUpperCase, trim } from '../../common/validation';

// DTO for GET /api/users?role=PROVIDER&search=ali&page=1&limit=10 (ADMIN only).
// Inherits page and limit from PaginationQueryDto.
export class QueryUsersDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: Role, description: 'Only users with this role' })
  @IsOptional()
  @Transform(toUpperCase) // ?role=admin works too
  @IsEnum(Role, {
    message: `role must be one of: ${Object.values(Role).join(', ')}`,
  })
  role?: Role;

  @ApiPropertyOptional({
    example: 'ali',
    description: 'Part of the name, email or phone (not case-sensitive)',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;
}
