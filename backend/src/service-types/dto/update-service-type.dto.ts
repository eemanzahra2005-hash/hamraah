// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, Max, Min } from 'class-validator';

// Day 11: body of PATCH /api/admin/service-types/:code (both optional,
// at least one is checked by the service). Money: at most 2 decimals.
export class UpdateServiceTypeDto {
  @ApiPropertyOptional({
    example: 350,
    minimum: 0,
    maximum: 50000,
    description: 'Fixed call-out fee (PKR)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(50000)
  baseFee?: number;

  @ApiPropertyOptional({
    example: 40,
    minimum: 0,
    maximum: 1000,
    description: 'PKR per km the provider travels (or tows)',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1000)
  perKmRate?: number;
}
