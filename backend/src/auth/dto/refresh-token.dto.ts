// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { IsJWT } from 'class-validator';

// DTO for POST /api/auth/refresh: the refresh token received at login
export class RefreshTokenDto {
  @ApiProperty({
    description: 'The refreshToken returned by /api/auth/login',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsJWT({ message: 'refreshToken must be a valid JWT' })
  refreshToken: string;
}
