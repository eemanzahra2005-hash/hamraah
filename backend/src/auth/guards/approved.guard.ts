// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role, VerificationStatus } from '../../common/enums';
import { PartnersService } from '../../partners/partners.service';
import { ProvidersService } from '../../providers/providers.service';
import { REQUIRE_APPROVED_KEY } from '../decorators/require-approved.decorator';
import { AuthRequest } from '../interfaces/auth-user.interface';

// APPROVAL guard (Day 3): "has an admin approved your business / profile?"
// Registered globally AFTER RolesGuard, so request.user is set and the role
// is already checked. It only does something on routes marked
// @RequireApproved(); every other route passes straight through.
@Injectable()
export class ApprovedGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly partnersService: PartnersService,
    private readonly providersService: ProvidersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Day 5: HTTP only (Socket.io access is checked in RealtimeGateway)
    if (context.getType() !== 'http') {
      return true;
    }
    const requiresApproval = this.reflector.getAllAndOverride<
      boolean | undefined
    >(REQUIRE_APPROVED_KEY, [context.getHandler(), context.getClass()]);
    if (!requiresApproval) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest<AuthRequest>();
    if (!user) {
      throw new ForbiddenException('Please log in first');
    }

    // Approval only exists for partners and providers. Which roles may call
    // the route at all is RolesGuard's job (@Roles), not this guard's.
    let account: string;
    let record: {
      verificationStatus: VerificationStatus;
      rejectionReason: string | null;
    } | null;
    if (user.role === Role.PARTNER) {
      account = 'partner';
      record = await this.partnersService.findByOwner(user.id);
    } else if (user.role === Role.PROVIDER) {
      account = 'provider';
      record = await this.providersService.findByUser(user.id);
    } else {
      return true;
    }

    if (!record) {
      throw new ForbiddenException(
        `No ${account} profile is linked to this account`,
      );
    }
    if (record.verificationStatus === VerificationStatus.APPROVED) {
      return true;
    }
    throw new ForbiddenException(
      ApprovedGuard.messageFor(
        account,
        record.verificationStatus,
        record.rejectionReason,
      ),
    );
  }

  // The 403 message tells the user exactly where their application stands
  static messageFor(
    account: string,
    status: VerificationStatus,
    reason: string | null,
  ): string {
    if (status === VerificationStatus.REJECTED) {
      return (
        `Your ${account} account was rejected` +
        (reason ? `: ${reason}` : '') +
        '. Upload a new document to apply again.'
      );
    }
    return `Your ${account} account is waiting for admin approval. You can use this once it is approved.`;
  }
}
