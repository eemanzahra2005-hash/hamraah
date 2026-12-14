// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';

// @RequireApproved() marks a "work route": a PARTNER or PROVIDER can only
// use it after an ADMIN approved their account. PENDING and REJECTED
// accounts can still log in, see their profile and upload documents,
// but ApprovedGuard answers 403 on these routes.
// applyDecorators: the metadata for the guard + the 403 note for Swagger.
export const REQUIRE_APPROVED_KEY = 'requireApproved';
export const RequireApproved = () =>
  applyDecorators(
    SetMetadata(REQUIRE_APPROVED_KEY, true),
    ApiForbiddenResponse({
      description: 'Wrong role, or the account is not APPROVED by an admin yet',
    }),
  );
