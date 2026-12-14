// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { toBoolean } from '../../common/validation';

// GET /api/notifications/me?unread=true&page=1&limit=10
export class QueryNotificationsDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    type: Boolean,
    description: 'true = only notifications that are not read yet',
  })
  @IsOptional()
  @Transform(toBoolean) // "true" (text) -> true (boolean)
  @IsBoolean({ message: 'unread must be true or false' })
  unread?: boolean;
}
