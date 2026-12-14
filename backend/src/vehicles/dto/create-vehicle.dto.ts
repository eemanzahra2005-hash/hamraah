// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import {
  normalisePlate,
  PLATE_MESSAGE,
  PLATE_REGEX,
  trim,
} from '../../common/validation';

// Next year's models are already on sale, so the latest allowed year is +1
const LATEST_MODEL_YEAR = new Date().getFullYear() + 1;

// DTO for POST /api/vehicles. The owner is NOT in the DTO: it is always the
// logged-in customer, taken from the JWT.
export class CreateVehicleDto {
  @ApiProperty({
    description: 'id of a model from GET /api/vehicle-specs',
    example: '0b6c8f0e-6a39-4a8e-9a77-3e2f1f7f9c11',
  })
  @IsUUID('all', {
    message: 'specId must be a valid id from /api/vehicle-specs',
  })
  specId: string;

  @ApiProperty({ example: 2021, minimum: 1980, maximum: LATEST_MODEL_YEAR })
  @IsInt()
  @Min(1980)
  @Max(LATEST_MODEL_YEAR)
  year: number;

  @ApiProperty({
    example: 'ICT-1234',
    description: 'Number plate, e.g. ICT-1234, LEB-12-1234 or ICT-AQB-482',
  })
  @Transform(normalisePlate) // " ict 1234 " -> "ICT-1234"
  @IsString()
  @Matches(PLATE_REGEX, { message: PLATE_MESSAGE })
  plateNumber: string;

  @ApiProperty({ example: 'White' })
  @Transform(trim)
  @IsString()
  @Length(3, 30)
  colour: string;
}
