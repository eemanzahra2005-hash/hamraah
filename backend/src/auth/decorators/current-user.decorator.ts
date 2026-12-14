// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthRequest, AuthUser } from '../interfaces/auth-user.interface';

// Custom parameter decorator: gives a controller method the logged-in user
// that JwtAuthGuard put on request.user.
//   @CurrentUser() user: AuthUser      -> the whole user
//   @CurrentUser('id') userId: string  -> only one field
export const CurrentUser = createParamDecorator(
  (field: keyof AuthUser | undefined, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const user = request.user;
    return field ? user?.[field] : user;
  },
);
