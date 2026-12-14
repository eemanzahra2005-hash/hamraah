// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';
import { VehicleType } from '../../common/enums';

// DTO for the query string of GET /api/vehicle-specs?type=CAR
// The global ValidationPipe checks it before the controller runs.
export class QueryVehicleSpecsDto {
  @ApiPropertyOptional({ enum: VehicleType, description: 'CAR or BIKE' })
  @IsOptional()
  // class-transformer: accept ?type=car as well as ?type=CAR
  @Transform(({ value }) =>
    typeof value === 'string' ? value.toUpperCase() : value,
  )
  @IsEnum(VehicleType, { message: 'type must be CAR or BIKE' })
  type?: VehicleType;
}
