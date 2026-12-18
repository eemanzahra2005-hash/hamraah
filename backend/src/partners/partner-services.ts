// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 11: which services a petrol pump or a workshop may list as "services
// offered" (partner onboarding and business profile). Pure functions, no
// database, so the unit test checks the rules directly.
import { BadRequestException } from '@nestjs/common';
import { PartnerType, ServiceCode } from '../common/enums';

const { FUEL, TYRE, BATTERY, MECHANIC, TOWING } = ServiceCode;

// A pump sells fuel (its riders deliver it) and often has a tyre and
// battery corner; a workshop repairs, so it never sells fuel.
export const SERVICES_BY_PARTNER_TYPE: Readonly<
  Record<PartnerType, readonly ServiceCode[]>
> = {
  [PartnerType.PETROL_PUMP]: [FUEL, TYRE, BATTERY],
  [PartnerType.WORKSHOP]: [MECHANIC, TYRE, BATTERY, TOWING],
};

// Used when the registration does not send "services" (older clients,
// Postman) and by the seed for the demo businesses
export const DEFAULT_PARTNER_SERVICES: Readonly<
  Record<PartnerType, readonly ServiceCode[]>
> = {
  [PartnerType.PETROL_PUMP]: [FUEL],
  [PartnerType.WORKSHOP]: [MECHANIC, TYRE, BATTERY],
};

const TYPE_LABEL: Record<PartnerType, string> = {
  [PartnerType.PETROL_PUMP]: 'petrol pump',
  [PartnerType.WORKSHOP]: 'workshop',
};

// 400 if a service does not fit the business type, or a pump forgot FUEL.
// Returns the codes without duplicates, in the order they were sent.
export function checkPartnerServices(
  type: PartnerType,
  codes: readonly ServiceCode[],
): ServiceCode[] {
  const unique = [...new Set(codes)];
  if (unique.length === 0) {
    throw new BadRequestException('services must contain at least one service');
  }
  const allowed = SERVICES_BY_PARTNER_TYPE[type];
  const notAllowed = unique.filter((code) => !allowed.includes(code));
  if (notAllowed.length > 0) {
    throw new BadRequestException(
      `A ${TYPE_LABEL[type]} cannot offer ${notAllowed.join(', ')}. Allowed: ${allowed.join(', ')}`,
    );
  }
  if (type === PartnerType.PETROL_PUMP && !unique.includes(FUEL)) {
    throw new BadRequestException(
      'A petrol pump must offer FUEL: its riders deliver fuel from the pump',
    );
  }
  return unique;
}
