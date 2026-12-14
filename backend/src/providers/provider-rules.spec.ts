// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Unit tests for the provider approval rules (plain functions, no mocks)
import { BadRequestException } from '@nestjs/common';
import { PartnerType, ServiceCode, VerificationStatus } from '../common/enums';
import { assertFuelRiderRule, assertProviderCanWork } from './provider-rules';

const approvedPump = {
  businessName: 'PSO Blue Area Service Station',
  type: PartnerType.PETROL_PUMP,
  verificationStatus: VerificationStatus.APPROVED,
};
const pendingPump = {
  ...approvedPump,
  businessName: 'Go Petroleum I-10 Markaz',
  verificationStatus: VerificationStatus.PENDING,
};
const approvedWorkshop = {
  businessName: 'Capital Auto Care Workshop',
  type: PartnerType.WORKSHOP,
  verificationStatus: VerificationStatus.APPROVED,
};
const pendingWorkshop = {
  ...approvedWorkshop,
  verificationStatus: VerificationStatus.PENDING,
};

describe('assertFuelRiderRule', () => {
  it('accepts a fuel rider of an APPROVED petrol pump', () => {
    expect(() =>
      assertFuelRiderRule([ServiceCode.FUEL], approvedPump),
    ).not.toThrow();
  });

  it('refuses a fuel rider with no partner', () => {
    expect(() => assertFuelRiderRule([ServiceCode.FUEL], null)).toThrow(
      BadRequestException,
    );
  });

  it('refuses a fuel rider of a workshop (fuel comes from a pump)', () => {
    expect(() =>
      assertFuelRiderRule([ServiceCode.FUEL], approvedWorkshop),
    ).toThrow('A fuel rider must belong to a petrol pump');
  });

  it('refuses a fuel rider of a pump that is not approved yet', () => {
    expect(() =>
      assertFuelRiderRule([ServiceCode.FUEL, ServiceCode.TYRE], pendingPump),
    ).toThrow('Go Petroleum I-10 Markaz is not approved yet');
  });

  it('does not apply to providers without FUEL', () => {
    expect(() => assertFuelRiderRule([ServiceCode.TYRE], null)).not.toThrow();
  });
});

describe('assertProviderCanWork', () => {
  it('accepts an independent mechanic (no partner)', () => {
    expect(() =>
      assertProviderCanWork([ServiceCode.MECHANIC], null),
    ).not.toThrow();
  });

  it('refuses a mechanic of a workshop that is not approved', () => {
    expect(() =>
      assertProviderCanWork([ServiceCode.MECHANIC], pendingWorkshop),
    ).toThrow('is not an approved business yet');
  });
});
