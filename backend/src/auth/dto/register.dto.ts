// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  capitalise,
  normalisePhone,
  PASSWORD_MAX,
  PASSWORD_MESSAGE,
  PASSWORD_MIN,
  PASSWORD_REGEX,
  PK_MOBILE_MESSAGE,
  PK_MOBILE_REGEX,
  SUPPORTED_CITIES,
  toLowerCaseEmail,
  trim,
} from '../../common/validation';

// DTO for POST /api/auth/register. The global ValidationPipe checks every
// rule below before AuthService runs. There is NO "role" field: whitelist +
// forbidNonWhitelisted reject { "role": "ADMIN" } with 400, and the service
// always creates a CUSTOMER. Nobody can make themselves an admin.
export class RegisterDto {
  @ApiProperty({ example: 'Sara Ahmed', minLength: 2, maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  name: string;

  @ApiProperty({ example: 'sara@example.com' })
  @Transform(toLowerCaseEmail)
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(150)
  email: string;

  @ApiProperty({
    example: '03001234567',
    description:
      'Pakistani mobile number, 03 followed by 9 digits (dashes and spaces are removed)',
  })
  @Transform(normalisePhone)
  @IsString()
  @Matches(PK_MOBILE_REGEX, { message: PK_MOBILE_MESSAGE })
  phone: string;

  @ApiProperty({
    example: 'Hamraah2026',
    minLength: PASSWORD_MIN,
    maxLength: PASSWORD_MAX,
    description:
      'At least 8 characters, with at least one letter and one number',
  })
  @IsString()
  @MinLength(PASSWORD_MIN)
  @MaxLength(PASSWORD_MAX)
  @Matches(PASSWORD_REGEX, { message: PASSWORD_MESSAGE })
  password: string;

  @ApiProperty({ enum: SUPPORTED_CITIES, example: 'Islamabad' })
  @Transform(capitalise)
  @IsIn(SUPPORTED_CITIES, {
    message: `city must be one of: ${SUPPORTED_CITIES.join(', ')}`,
  })
  city: string;
}
