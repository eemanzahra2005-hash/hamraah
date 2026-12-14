// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

// DTO for PATCH /api/providers/me/availability
export class UpdateAvailabilityDto {
  @ApiProperty({
    example: true,
    description: 'true = online (can receive jobs), false = offline',
  })
  @IsBoolean()
  isOnline: boolean;
}
