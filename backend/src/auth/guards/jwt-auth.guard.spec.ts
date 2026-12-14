// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Unit tests for the global JwtAuthGuard, with jest mocks for
// JwtService, ConfigService and UsersService.
import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../../common/enums';
import { UsersService } from '../../users/users.service';
import { AuthRequest } from '../interfaces/auth-user.interface';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const jwtService = { verifyAsync: jest.fn() };
  const config = { getOrThrow: jest.fn(() => 'test-access-secret') };
  const usersService = { findById: jest.fn() };

  const guard = new JwtAuthGuard(
    reflector as unknown as Reflector,
    jwtService as unknown as JwtService,
    config as unknown as ConfigService,
    usersService as unknown as UsersService,
  );

  // Fake ExecutionContext around a request with the given Authorization header
  function contextWith(authorization?: string) {
    const request = { headers: { authorization } } as AuthRequest;
    const context = {
      getType: () => 'http',
      getHandler: () => () => undefined,
      getClass: () => class {},
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { context, request };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride.mockReturnValue(false); // not @Public()
  });

  // Day 5: Socket.io messages are authenticated by RealtimeGateway on connect
  it('does not check Socket.io messages (no HTTP headers there)', async () => {
    const wsContext = {
      getType: () => 'ws',
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(wsContext)).resolves.toBe(true);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('lets @Public() routes through without a token', async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    await expect(guard.canActivate(contextWith().context)).resolves.toBe(true);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('throws 401 when the Authorization header is missing', async () => {
    await expect(
      guard.canActivate(contextWith().context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('throws 401 when the token is invalid or expired', async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    await expect(
      guard.canActivate(contextWith('Bearer bad.token.here').context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('throws 403 when the account has been deactivated', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 'u1' });
    usersService.findById.mockResolvedValue({ id: 'u1', isActive: false });
    await expect(
      guard.canActivate(contextWith('Bearer good.token.here').context),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('puts the user on request.user for a valid token', async () => {
    jwtService.verifyAsync.mockResolvedValue({ sub: 'u1' });
    usersService.findById.mockResolvedValue({
      id: 'u1',
      name: 'Ayesha Khan',
      email: 'ayesha@hamraah.pk',
      role: Role.CUSTOMER,
      isActive: true,
    });
    const { context, request } = contextWith('Bearer good.token.here');

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 'u1',
      name: 'Ayesha Khan',
      email: 'ayesha@hamraah.pk',
      role: Role.CUSTOMER,
    });
    // The token was checked with the ACCESS secret
    expect(jwtService.verifyAsync).toHaveBeenCalledWith('good.token.here', {
      secret: 'test-access-secret',
    });
  });
});
