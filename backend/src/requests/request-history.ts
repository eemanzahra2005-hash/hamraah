// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4: EVERY status change of a request goes through changeStatus().
// One function = one place where the state machine is checked and the
// RequestStatusHistory row is written, so no status can change silently.
import { EntityManager } from 'typeorm';
import { RequestStatus } from '../common/enums';
import { User } from '../users/entities/user.entity';
import { RequestStatusHistory } from './entities/request-status-history.entity';
import { ServiceRequest } from './entities/service-request.entity';
import { assertTransition } from './request-state-machine';

// Moves the request to a new status inside the caller's transaction:
// 1. the state machine says if the move is allowed (409 if not)
// 2. the request is saved (other changed fields are saved with it)
// 3. a history row records who did it, when, and why (note)
// changedById = null means "the system" (e.g. the dispatcher).
export async function changeStatus(
  manager: EntityManager,
  request: ServiceRequest,
  to: RequestStatus,
  changedById: string | null,
  note?: string | null,
): Promise<void> {
  assertTransition(request.status, to);
  request.status = to;
  await manager.save(request);
  await addHistory(manager, request.id, to, changedById, note);
}

// A timeline row WITHOUT a status change, for events the customer should
// see: "no provider available", "searching again", "OTP verified".
export async function addHistory(
  manager: EntityManager,
  requestId: string,
  status: RequestStatus,
  changedById: string | null,
  note?: string | null,
): Promise<void> {
  await manager.insert(RequestStatusHistory, {
    request: { id: requestId } as ServiceRequest,
    status,
    changedBy: changedById ? ({ id: changedById } as User) : null,
    note: note ?? null,
  });
}
