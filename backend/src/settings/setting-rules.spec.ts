// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { BadRequestException } from '@nestjs/common';
import { SettingKey } from '../common/enums';
import { checkSettingValue, SETTING_RULES } from './setting-rules';

describe('checkSettingValue (Day 11 admin pricing)', () => {
  it('stores a fuel price as text with at most 2 decimals', () => {
    expect(checkSettingValue(SettingKey.FUEL_PRICE_PETROL, 270)).toBe('270');
    expect(checkSettingValue(SettingKey.FUEL_PRICE_PETROL, 265.456)).toBe(
      '265.46',
    );
  });

  it('refuses a fuel price outside 50-1000 PKR', () => {
    expect(() => checkSettingValue(SettingKey.FUEL_PRICE_DIESEL, 5)).toThrow(
      'Diesel price must be between 50 and 1000 (PKR / litre)',
    );
  });

  it('caps the commission at 50%', () => {
    expect(
      checkSettingValue(SettingKey.PLATFORM_COMMISSION_PERCENT, 12.5),
    ).toBe('12.5');
    expect(() =>
      checkSettingValue(SettingKey.PLATFORM_COMMISSION_PERCENT, 60),
    ).toThrow(BadRequestException);
  });

  it('wants whole hours for the night window', () => {
    expect(checkSettingValue(SettingKey.NIGHT_START_HOUR, 22)).toBe('22');
    expect(() => checkSettingValue(SettingKey.NIGHT_END_HOUR, 6.5)).toThrow(
      'Night ends at must be a whole number',
    );
  });

  it('refuses NaN', () => {
    expect(() =>
      checkSettingValue(SettingKey.CANCELLATION_FEE, Number.NaN),
    ).toThrow('CANCELLATION_FEE must be a number');
  });

  it('has a rule for every setting key', () => {
    for (const key of Object.values(SettingKey)) {
      expect(SETTING_RULES[key]).toBeDefined();
    }
  });
});
