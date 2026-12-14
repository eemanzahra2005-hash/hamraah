// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';
import { ProviderVehicleType, ServiceCode } from '../../common/enums';
import {
  CNIC_MESSAGE,
  CNIC_REGEX,
  normaliseCnic,
  toUpperCase,
  toUpperCaseEach,
} from '../../common/validation';
import { RegisterDto } from './register.dto';

const SERVICE_CODES = Object.values(ServiceCode);

// DTO for POST /api/auth/register/provider (public).
// Inherits the login fields and rules of RegisterDto (class inheritance),
// then adds the work details. The account is created as a PROVIDER whose
// profile is PENDING until an admin approves it.
export class RegisterProviderDto extends RegisterDto {
  @ApiProperty({
    enum: ServiceCode,
    isArray: true,
    example: [ServiceCode.FUEL],
    description:
      'Service codes from GET /api/service-types. FUEL needs the partnerId of an approved petrol pump.',
  })
  @Transform(toUpperCaseEach) // ["fuel"] works too
  @IsArray()
  @ArrayNotEmpty({ message: 'services must contain at least one service' })
  @ArrayMaxSize(SERVICE_CODES.length)
  @ArrayUnique({ message: 'services must not contain the same code twice' })
  @IsEnum(ServiceCode, {
    each: true, // check every item of the array
    message: `each service must be one of: ${SERVICE_CODES.join(', ')}`,
  })
  services: ServiceCode[];

  @ApiProperty({
    enum: ProviderVehicleType,
    example: ProviderVehicleType.BIKE,
    description: 'What you ride or drive to reach the customer',
  })
  @Transform(toUpperCase)
  @IsEnum(ProviderVehicleType, {
    message: `vehicleType must be one of: ${Object.values(ProviderVehicleType).join(', ')}`,
  })
  vehicleType: ProviderVehicleType;

  @ApiProperty({
    example: '61101-1234567-1',
    description:
      'CNIC number, 12345-1234567-1 (13 digits without dashes also work)',
  })
  @Transform(normaliseCnic)
  @IsString()
  @Matches(CNIC_REGEX, { message: CNIC_MESSAGE })
  cnicNumber: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'id of an APPROVED petrol pump or workshop to work for (from GET /api/partners). Required for FUEL.',
  })
  @IsOptional()
  @IsUUID('all', { message: 'partnerId must be a valid id from /api/partners' })
  partnerId?: string;
}
