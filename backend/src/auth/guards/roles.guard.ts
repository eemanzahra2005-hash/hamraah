// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../../common/enums';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthRequest } from '../interfaces/auth-user.interface';

// AUTHORIZATION guard ("are you allowed to do this?"). Registered globally
// AFTER JwtAuthGuard, so request.user is already set when it runs.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Day 5: HTTP only (Socket.io access is checked in RealtimeGateway)
    if (context.getType() !== 'http') {
      return true;
    }
    // Roles from @Roles(...) on the method, or else on the controller class
    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No @Roles() = any logged-in user may use the route
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest<AuthRequest>();
    if (!user || !requiredRoles.includes(user.role)) {
      // 403 Forbidden: we know who you are, but your role is not allowed here
      throw new ForbiddenException(
        `Only ${requiredRoles.join(' or ')} accounts can use this route`,
      );
    }
    return true;
  }
}
