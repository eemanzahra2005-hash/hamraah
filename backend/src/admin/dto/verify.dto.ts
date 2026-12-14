// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { VerificationStatus } from '../../common/enums';
import { toUpperCase, trim } from '../../common/validation';

// An admin can only approve or reject (PENDING is the starting state)
const DECISIONS = [VerificationStatus.APPROVED, VerificationStatus.REJECTED];

// DTO for PATCH /api/admin/partners/:id/verify and /api/admin/providers/:id/verify
export class VerifyDto {
  @ApiProperty({ enum: DECISIONS, example: VerificationStatus.APPROVED })
  @Transform(toUpperCase)
  @IsIn(DECISIONS, { message: 'status must be APPROVED or REJECTED' })
  status: VerificationStatus.APPROVED | VerificationStatus.REJECTED;

  // Conditional validation: @ValidateIf runs the rules below only when it
  // returns true. So "reason" is REQUIRED when rejecting (the applicant must
  // be told why) and optional when approving (ignored if sent).
  @ApiPropertyOptional({
    example: 'The CNIC picture is blurred. Please upload a clear photo.',
    maxLength: 500,
    description: 'Required when status is REJECTED; shown to the applicant',
  })
  @ValidateIf(
    (dto: VerifyDto) =>
      dto.status === VerificationStatus.REJECTED || dto.reason !== undefined,
  )
  @Transform(trim)
  @MaxLength(500)
  @IsString()
  @IsNotEmpty({ message: 'reason is required when rejecting' }) // listed first in the 400
  reason?: string;
}
