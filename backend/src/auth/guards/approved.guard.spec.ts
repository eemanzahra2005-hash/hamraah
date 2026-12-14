// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Unit tests for ApprovedGuard (@RequireApproved). PartnersService and
// ProvidersService are jest mocks; a real Reflector reads real decorators.
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role, VerificationStatus } from '../../common/enums';
import { PartnersService } from '../../partners/partners.service';
import { ProvidersService } from '../../providers/providers.service';
import { RequireApproved } from '../decorators/require-approved.decorator';
import { AuthUser } from '../interfaces/auth-user.interface';
import { ApprovedGuard } from './approved.guard';

// A controller used only by these tests, with real decorator metadata
class TestController {
  @RequireApproved()
  workRoute(this: void) {}

  profileRoute(this: void) {}
}

function contextFor(
  user: AuthUser | undefined,
  handler: () => void = TestController.prototype.workRoute,
): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => TestController,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

const partnerUser: AuthUser = {
  id: 'u-partner',
  name: 'Tariq Mehmood',
  email: 'tariq@hamraah.pk',
  role: Role.PARTNER,
};
const providerUser: AuthUser = {
  ...partnerUser,
  id: 'u-provider',
  role: Role.PROVIDER,
};
const customerUser: AuthUser = {
  ...partnerUser,
  id: 'u-customer',
  role: Role.CUSTOMER,
};

describe('ApprovedGuard', () => {
  const partnersService = { findByOwner: jest.fn() };
  const providersService = { findByUser: jest.fn() };
  const guard = new ApprovedGuard(
    new Reflector(),
    partnersService as unknown as PartnersService,
    providersService as unknown as ProvidersService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('lets every user through on a route WITHOUT @RequireApproved()', async () => {
    const context = contextFor(
      providerUser,
      TestController.prototype.profileRoute,
    );
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(providersService.findByUser).not.toHaveBeenCalled(); // no DB query
  });

  it('lets an APPROVED provider through', async () => {
    providersService.findByUser.mockResolvedValue({
      verificationStatus: VerificationStatus.APPROVED,
      rejectionReason: null,
    });
    await expect(guard.canActivate(contextFor(providerUser))).resolves.toBe(
      true,
    );
    expect(providersService.findByUser).toHaveBeenCalledWith('u-provider');
  });

  it('blocks a PENDING provider with 403 "waiting for admin approval"', async () => {
    providersService.findByUser.mockResolvedValue({
      verificationStatus: VerificationStatus.PENDING,
      rejectionReason: null,
    });
    const attempt = guard.canActivate(contextFor(providerUser));
    await expect(attempt).rejects.toBeInstanceOf(ForbiddenException);
    await expect(attempt).rejects.toThrow('waiting for admin approval');
  });

  it('blocks a REJECTED partner with 403 and tells them the reason', async () => {
    partnersService.findByOwner.mockResolvedValue({
      verificationStatus: VerificationStatus.REJECTED,
      rejectionReason: 'Licence document is expired',
    });
    await expect(guard.canActivate(contextFor(partnerUser))).rejects.toThrow(
      'Your partner account was rejected: Licence document is expired',
    );
  });

  it('blocks a partner account that has no business row', async () => {
    partnersService.findByOwner.mockResolvedValue(null);
    await expect(guard.canActivate(contextFor(partnerUser))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('does not apply to other roles (RolesGuard decides who may call)', async () => {
    await expect(guard.canActivate(contextFor(customerUser))).resolves.toBe(
      true,
    );
    expect(partnersService.findByOwner).not.toHaveBeenCalled();
    expect(providersService.findByUser).not.toHaveBeenCalled();
  });
});
