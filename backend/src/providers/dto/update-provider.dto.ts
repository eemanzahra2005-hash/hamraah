// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, Matches } from 'class-validator';
import { RegisterProviderDto } from '../../auth/dto/register-provider.dto';
import {
  normalisePlate,
  PLATE_MESSAGE,
  PLATE_REGEX,
  trim,
} from '../../common/validation';

// DTO for PATCH /api/providers/me: services and vehicleType only, both
// optional, with the same rules as registration (PickType + PartialType).
// cnicNumber, partnerId and verificationStatus cannot be changed here (400).
export class UpdateProviderDto extends PartialType(
  PickType(RegisterProviderDto, ['services', 'vehicleType'] as const),
) {
  // Day 10: the vehicle details step of the onboarding wizard.
  // Same plate rule (and the same clean-up) as a customer's vehicle.
  @ApiPropertyOptional({
    example: 'ICT-1234',
    description: 'Registration plate of the vehicle I ride or drive',
  })
  @IsOptional()
  @Transform(normalisePlate) // " ict 1234 " -> "ICT-1234"
  @IsString()
  @Matches(PLATE_REGEX, { message: PLATE_MESSAGE })
  vehicleNumber?: string;

  @ApiPropertyOptional({ example: 'Honda CD 70 (2022)', maxLength: 60 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  vehicleModel?: string;
}
