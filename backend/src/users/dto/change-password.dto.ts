// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  PASSWORD_MAX,
  PASSWORD_MESSAGE,
  PASSWORD_MIN,
  PASSWORD_REGEX,
} from '../../common/validation';

// DTO for PATCH /api/users/me/password
export class ChangePasswordDto {
  @ApiProperty({ example: 'Demo@123', description: 'Your current password' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(PASSWORD_MAX)
  oldPassword: string;

  // Same rules as on the register form
  @ApiProperty({
    example: 'NewPass2026',
    minLength: PASSWORD_MIN,
    description:
      'At least 8 characters, with at least one letter and one number',
  })
  @IsString()
  @MinLength(PASSWORD_MIN)
  @MaxLength(PASSWORD_MAX)
  @Matches(PASSWORD_REGEX, { message: PASSWORD_MESSAGE })
  newPassword: string;
}
