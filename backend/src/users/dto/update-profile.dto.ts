// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { PartialType, PickType } from '@nestjs/swagger';
import { RegisterDto } from '../../auth/dto/register.dto';

// DTO for PATCH /api/users/me, built from RegisterDto with mapped types:
// - PickType keeps only name, phone and city, with their validation rules
// - PartialType makes them optional, so the user can send just one field
// email, password and role are NOT in this DTO, so the global ValidationPipe
// (forbidNonWhitelisted) answers 400 "property role should not exist".
// We import from @nestjs/swagger (not @nestjs/mapped-types) so the
// @ApiProperty docs are copied to Swagger as well.
export class UpdateProfileDto extends PartialType(
  PickType(RegisterDto, ['name', 'phone', 'city'] as const),
) {}
