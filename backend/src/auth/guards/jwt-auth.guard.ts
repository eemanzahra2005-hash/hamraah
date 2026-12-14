// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../../users/users.service';
import { ACCOUNT_DISABLED_MESSAGE } from '../auth.constants';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthRequest, JwtPayload } from '../interfaces/auth-user.interface';

// AUTHENTICATION guard ("who are you?"). Registered globally with APP_GUARD,
// so it runs before every route handler. Built with @nestjs/jwt, without Passport,
// following the NestJS docs.
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Day 5: global guards also run on Socket.io messages. Sockets are
    // checked once, on connect, by RealtimeGateway (JWT in the handshake),
    // and a message has no HTTP headers, so this guard is for HTTP only.
    if (context.getType() !== 'http') {
      return true;
    }

    // 1. Routes marked @Public() (login, register, health...) need no token.
    //    getAllAndOverride checks the method first, then the controller class.
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) {
      return true;
    }

    // 2. Read the token from the header "Authorization: Bearer <token>"
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = this.extractBearerToken(request);
    if (!token) {
      throw new UnauthorizedException('Please log in: access token missing');
    }

    // 3. Check the signature and expiry with the ACCESS secret.
    //    A refresh token is signed with a different secret, so it fails here.
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Access token is invalid or expired');
    }

    // 4. Load the user from the database, so a deactivated or deleted
    //    account is blocked at once (not only when its token expires),
    //    and the role is always the current one.
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('This account no longer exists');
    }
    if (!user.isActive) {
      throw new ForbiddenException(ACCOUNT_DISABLED_MESSAGE);
    }

    // 5. Attach the user to the request. @CurrentUser() and RolesGuard read it.
    request.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    return true;
  }

  private extractBearerToken(request: AuthRequest): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' && token ? token : undefined;
  }
}
