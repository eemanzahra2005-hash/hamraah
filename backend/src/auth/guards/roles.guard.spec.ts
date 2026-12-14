// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Unit tests for RolesGuard. The ExecutionContext is a hand-made fake, and
// Reflector is spied on with jest, so no HTTP server is needed.
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../../common/enums';
import { Roles, ROLES_KEY } from '../decorators/roles.decorator';
import { AuthUser } from '../interfaces/auth-user.interface';
import { RolesGuard } from './roles.guard';

// A controller used only by these tests, with real @Roles metadata.
// "this: void" tells TypeScript these methods never use "this", so they
// can safely be passed around as plain functions (like Nest does).
class TestController {
  @Roles(Role.ADMIN)
  adminOnly(this: void) {}

  openToAll(this: void) {}
}

// Builds a fake ExecutionContext for a request made by "user"
function contextFor(
  user: AuthUser | undefined,
  handler: () => void = TestController.prototype.openToAll,
): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => TestController,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

const customer: AuthUser = {
  id: 'c1',
  name: 'Ayesha',
  email: 'ayesha@hamraah.pk',
  role: Role.CUSTOMER,
};
const admin: AuthUser = { ...customer, id: 'a1', role: Role.ADMIN };

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  afterEach(() => jest.restoreAllMocks());

  it('allows any logged-in user when the route has no @Roles()', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(contextFor(customer))).toBe(true);
  });

  it('allows a user whose role is listed in @Roles()', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);
    expect(guard.canActivate(contextFor(admin))).toBe(true);
  });

  it('throws 403 Forbidden when the role is not allowed', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);
    expect(() => guard.canActivate(contextFor(customer))).toThrow(
      ForbiddenException,
    );
  });

  it('throws 403 Forbidden when there is no user on the request', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.CUSTOMER]);
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(
      ForbiddenException,
    );
  });

  it('reads the roles from the method first, then from the controller', () => {
    const spy = jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue(undefined);
    guard.canActivate(contextFor(customer, TestController.prototype.adminOnly));
    expect(spy).toHaveBeenCalledWith(ROLES_KEY, [
      TestController.prototype.adminOnly,
      TestController,
    ]);
  });

  it('works with the real @Roles(Role.ADMIN) decorator metadata', () => {
    // No mock here: the real Reflector reads what @Roles stored
    const adminRoute = TestController.prototype.adminOnly;
    expect(guard.canActivate(contextFor(admin, adminRoute))).toBe(true);
    expect(() => guard.canActivate(contextFor(customer, adminRoute))).toThrow(
      ForbiddenException,
    );
  });
});
