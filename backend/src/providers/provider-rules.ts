// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { BadRequestException } from '@nestjs/common';
import { PartnerType, ServiceCode, VerificationStatus } from '../common/enums';
import { Partner } from '../partners/entities/partner.entity';

// The fields of a partner the rule needs (a full Partner also fits)
type PartnerInfo = Pick<
  Partner,
  'businessName' | 'type' | 'verificationStatus'
> | null;

// Business rule: a fuel rider must belong to an APPROVED petrol pump.
// The fuel comes from the pump, so a rider without one cannot deliver it.
// Checked in four places: provider registration, PATCH /providers/me,
// going online, and when an admin approves the provider.
export function assertFuelRiderRule(
  serviceCodes: ServiceCode[],
  partner: PartnerInfo,
): void {
  if (!serviceCodes.includes(ServiceCode.FUEL)) {
    return; // the rule only applies to fuel riders
  }
  if (!partner || partner.type !== PartnerType.PETROL_PUMP) {
    throw new BadRequestException(
      'A fuel rider must belong to a petrol pump: send the partnerId of an approved petrol pump',
    );
  }
  if (partner.verificationStatus !== VerificationStatus.APPROVED) {
    throw new BadRequestException(
      `${partner.businessName} is not approved yet, so its riders cannot deliver fuel`,
    );
  }
}

// A provider can only work for a business that the admin has approved
// (independent providers, partner = null, are always fine)
export function assertPartnerIsApproved(partner: PartnerInfo): void {
  if (partner && partner.verificationStatus !== VerificationStatus.APPROVED) {
    throw new BadRequestException(
      `${partner.businessName} is not an approved business yet, so providers cannot work for it`,
    );
  }
}

// Both rules together: used at registration, when going online and when an
// admin approves a provider. (Fuel first, because its message is clearer.)
export function assertProviderCanWork(
  serviceCodes: ServiceCode[],
  partner: PartnerInfo,
): void {
  assertFuelRiderRule(serviceCodes, partner);
  assertPartnerIsApproved(partner);
}
