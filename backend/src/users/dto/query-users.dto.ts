// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { SortedPaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Role } from '../../common/enums';
import { toUpperCase, trim } from '../../common/validation';

// UI round "professional tables": the columns of the admin's users table
// that can be sorted (?sort=name&order=asc)
export const USER_SORTS = ['createdAt', 'name', 'email', 'role'] as const;
export type UserSort = (typeof USER_SORTS)[number];

// DTO for GET /api/users?role=PROVIDER&search=ali&page=1&limit=10 (ADMIN only).
// Inherits page and limit from PaginationQueryDto, order from
// SortedPaginationQueryDto.
export class QueryUsersDto extends SortedPaginationQueryDto {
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

  @ApiPropertyOptional({ enum: USER_SORTS, default: 'createdAt' })
  @IsOptional()
  @IsIn(USER_SORTS, {
    message: `sort must be one of: ${USER_SORTS.join(', ')}`,
  })
  sort?: UserSort;
}
