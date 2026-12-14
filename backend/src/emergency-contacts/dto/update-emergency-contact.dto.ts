// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { PartialType } from '@nestjs/swagger';
import { CreateEmergencyContactDto } from './create-emergency-contact.dto';

// DTO for PATCH /api/users/me/emergency-contacts/:id: every field optional
export class UpdateEmergencyContactDto extends PartialType(
  CreateEmergencyContactDto,
) {}
