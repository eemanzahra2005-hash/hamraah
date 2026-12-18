// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { PartnerType, ServiceCode } from '../../common/enums';
import {
  normalisePhone,
  PK_PHONE_MESSAGE,
  PK_PHONE_REGEX,
  toUpperCase,
  toUpperCaseEach,
  trim,
} from '../../common/validation';
import { LocationDto } from '../../geo/location.dto';
import { RegisterDto } from './register.dto';

// DTO for POST /api/auth/register/partner (public).
// IntersectionType (mapped type) = every field AND rule of RegisterDto (the
// owner's login: name, email, phone, password, city) plus LocationDto (lat,
// lng inside Islamabad/Rawalpindi). The business fields are added below.
// As for customers, there is no role or status field: the service always
// creates a PARTNER whose business is PENDING until an admin approves it.
export class RegisterPartnerDto extends IntersectionType(
  RegisterDto,
  LocationDto,
) {
  @ApiProperty({
    example: 'Go Petroleum I-10 Markaz',
    minLength: 3,
    maxLength: 120,
  })
  @Transform(trim)
  @IsString()
  @Length(3, 120)
  businessName: string;

  @ApiProperty({ enum: PartnerType, example: PartnerType.PETROL_PUMP })
  @Transform(toUpperCase) // "petrol_pump" works too
  @IsEnum(PartnerType, { message: 'type must be PETROL_PUMP or WORKSHOP' })
  type: PartnerType;

  @ApiProperty({ example: 'I-10', description: 'Sector or area of the city' })
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  area: string;

  @ApiProperty({ example: 'I-10 Markaz, Islamabad' })
  @Transform(trim)
  @IsString()
  @Length(5, 255)
  address: string;

  @ApiPropertyOptional({
    example: '051-4440909',
    description:
      'Business phone shown on the map (landline or mobile). Defaults to your mobile number.',
  })
  @IsOptional()
  @Transform(normalisePhone)
  @IsString()
  @Matches(PK_PHONE_REGEX, { message: PK_PHONE_MESSAGE })
  businessPhone?: string;

  // Day 11: "services offered". Optional: left out, a pump offers FUEL and
  // a workshop MECHANIC, TYRE and BATTERY (DEFAULT_PARTNER_SERVICES). Which
  // codes fit which type is checked by the service (checkPartnerServices).
  @ApiPropertyOptional({
    enum: ServiceCode,
    isArray: true,
    example: [ServiceCode.FUEL, ServiceCode.TYRE],
    description:
      'A petrol pump: FUEL (required), TYRE, BATTERY. A workshop: MECHANIC, TYRE, BATTERY, TOWING.',
  })
  @IsOptional()
  @Transform(toUpperCaseEach) // ["fuel"] works too
  @IsArray()
  @ArrayNotEmpty({ message: 'services must contain at least one service' })
  @ArrayMaxSize(Object.values(ServiceCode).length)
  @ArrayUnique({ message: 'services must not contain the same code twice' })
  @IsEnum(ServiceCode, {
    each: true,
    message: `each service must be one of: ${Object.values(ServiceCode).join(', ')}`,
  })
  services?: ServiceCode[];
}
