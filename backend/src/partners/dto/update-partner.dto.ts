// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { PartialType, PickType } from '@nestjs/swagger';
import { RegisterPartnerDto } from '../../auth/dto/register-partner.dto';

// DTO for PATCH /api/partners/me, built with mapped types:
// - PickType keeps the business fields with their rules (same as registration)
// - PartialType makes every one of them optional
// "type" is NOT here: a petrol pump cannot turn into a workshop, because its
// fuel riders depend on it. Sending type, verificationStatus or email
// returns 400 (forbidNonWhitelisted).
export class UpdatePartnerDto extends PartialType(
  PickType(RegisterPartnerDto, [
    'businessName',
    'area',
    'address',
    'lat',
    'lng',
    'businessPhone',
    'services', // Day 11
  ] as const),
) {}
