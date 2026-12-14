// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { PASSWORD_MAX, toLowerCaseEmail } from '../../common/validation';

// DTO for POST /api/auth/login.
// The password rules (letter + number) are NOT checked here: a wrong
// password simply fails the bcrypt comparison and gets the generic 401.
export class LoginDto {
  @ApiProperty({ example: 'ayesha@hamraah.pk' })
  @Transform(toLowerCaseEmail)
  @IsEmail({}, { message: 'email must be a valid email address' })
  email: string;

  @ApiProperty({ example: 'Demo@123' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(PASSWORD_MAX)
  password: string;
}
