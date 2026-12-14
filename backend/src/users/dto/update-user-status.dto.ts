// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

// DTO for PATCH /api/users/:id/status (ADMIN only)
export class UpdateUserStatusDto {
  @ApiProperty({
    example: false,
    description: 'false = deactivate (the user cannot log in), true = activate',
  })
  @IsBoolean()
  isActive: boolean;
}
