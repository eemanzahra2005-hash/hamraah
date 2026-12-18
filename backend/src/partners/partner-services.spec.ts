// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { BadRequestException } from '@nestjs/common';
import { PartnerType, ServiceCode } from '../common/enums';
import {
  checkPartnerServices,
  DEFAULT_PARTNER_SERVICES,
  SERVICES_BY_PARTNER_TYPE,
} from './partner-services';

const { PETROL_PUMP, WORKSHOP } = PartnerType;
const { FUEL, TYRE, BATTERY, MECHANIC, TOWING } = ServiceCode;

describe('checkPartnerServices (Day 11)', () => {
  it('accepts a pump with fuel and a tyre corner, dropping duplicates', () => {
    expect(checkPartnerServices(PETROL_PUMP, [FUEL, TYRE, FUEL])).toEqual([
      FUEL,
      TYRE,
    ]);
  });

  it('accepts a workshop with repairs and towing', () => {
    expect(checkPartnerServices(WORKSHOP, [MECHANIC, TOWING])).toEqual([
      MECHANIC,
      TOWING,
    ]);
  });

  it('refuses fuel at a workshop (400, with the allowed list)', () => {
    expect(() => checkPartnerServices(WORKSHOP, [FUEL, MECHANIC])).toThrow(
      'A workshop cannot offer FUEL. Allowed: MECHANIC, TYRE, BATTERY, TOWING',
    );
  });

  it('refuses a pump without FUEL', () => {
    expect(() => checkPartnerServices(PETROL_PUMP, [TYRE])).toThrow(
      BadRequestException,
    );
  });

  it('refuses an empty list', () => {
    expect(() => checkPartnerServices(WORKSHOP, [])).toThrow(
      'services must contain at least one service',
    );
  });

  it('the defaults pass their own rule', () => {
    for (const type of [PETROL_PUMP, WORKSHOP]) {
      expect(
        checkPartnerServices(type, DEFAULT_PARTNER_SERVICES[type]),
      ).toEqual(DEFAULT_PARTNER_SERVICES[type]);
      expect(SERVICES_BY_PARTNER_TYPE[type]).toEqual(
        expect.arrayContaining([...DEFAULT_PARTNER_SERVICES[type]]),
      );
    }
    expect(DEFAULT_PARTNER_SERVICES[PETROL_PUMP]).not.toContain(BATTERY);
  });
});
