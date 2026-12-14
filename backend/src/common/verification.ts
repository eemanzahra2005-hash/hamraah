// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// The approval rules shared by partners and providers (both extend
// VerifiableEntity). Plain functions, so they are easy to unit test.
import { User } from '../users/entities/user.entity';
import { VerifiableEntity } from './entities/verifiable.entity';
import { VerificationStatus } from './enums';

// What the admin sends: APPROVED, or REJECTED with a reason
export interface VerificationDecision {
  status: VerificationStatus.APPROVED | VerificationStatus.REJECTED;
  reason?: string;
}

// Records the admin's decision: the new status, WHO decided and WHEN.
// The reason is only kept for a rejection; approving clears an old reason.
export function applyVerificationDecision(
  record: VerifiableEntity,
  decision: VerificationDecision,
  admin: { id: string; name: string },
): void {
  record.verificationStatus = decision.status;
  // Only the id is needed to save the foreign key (verifiedById);
  // the name is there so the response shows who approved it.
  record.verifiedBy = { id: admin.id, name: admin.name } as User;
  record.verifiedAt = new Date();
  record.rejectionReason =
    decision.status === VerificationStatus.REJECTED
      ? (decision.reason ?? null)
      : null;
}

// A REJECTED applicant who uploads a new document applies again: the status
// goes back to PENDING and the old decision is cleared, so the application
// shows up in the admin's pending list once more. Returns true if reopened.
export function reopenIfRejected(record: VerifiableEntity): boolean {
  if (record.verificationStatus !== VerificationStatus.REJECTED) {
    return false;
  }
  record.verificationStatus = VerificationStatus.PENDING;
  record.verifiedBy = null;
  record.verifiedAt = null;
  record.rejectionReason = null;
  return true;
}
