// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { SetMetadata } from '@nestjs/common';
import { Role } from '../../common/enums';

// @Roles(Role.ADMIN) on a route or controller stores the allowed roles as
// metadata. RolesGuard reads that list and blocks everyone else with 403.
export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
