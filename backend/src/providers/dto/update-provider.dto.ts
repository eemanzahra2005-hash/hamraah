// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { PartialType, PickType } from '@nestjs/swagger';
import { RegisterProviderDto } from '../../auth/dto/register-provider.dto';

// DTO for PATCH /api/providers/me: services and vehicleType only, both
// optional, with the same rules as registration (PickType + PartialType).
// cnicNumber, partnerId and verificationStatus cannot be changed here (400).
export class UpdateProviderDto extends PartialType(
  PickType(RegisterProviderDto, ['services', 'vehicleType'] as const),
) {}
