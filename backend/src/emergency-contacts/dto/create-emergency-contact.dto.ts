// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsString, Length, Matches } from 'class-validator';
import { ContactRelation } from '../../common/enums';
import {
  normalisePhone,
  PK_MOBILE_MESSAGE,
  PK_MOBILE_REGEX,
  toUpperCase,
  trim,
} from '../../common/validation';

// DTO for POST /api/users/me/emergency-contacts
export class CreateEmergencyContactDto {
  @ApiProperty({ example: 'Imran Khan' })
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  name: string;

  // Same phone rule as registration (a mobile number, so the SOS SMS can reach it)
  @ApiProperty({ example: '03011234567' })
  @Transform(normalisePhone)
  @IsString()
  @Matches(PK_MOBILE_REGEX, { message: PK_MOBILE_MESSAGE })
  phone: string;

  @ApiProperty({ enum: ContactRelation, example: ContactRelation.FATHER })
  @Transform(toUpperCase) // "father" works too
  @IsEnum(ContactRelation, {
    message: `relation must be one of: ${Object.values(ContactRelation).join(', ')}`,
  })
  relation: ContactRelation;
}
