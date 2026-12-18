// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 11: the allowed range of every admin-editable setting.
// One table, used by the server (PATCH /api/admin/settings refuses a value
// outside it) and sent to the admin's pricing page (GET /api/admin/settings),
// so the form shows the same limits. Pure, so it is unit tested directly.
import { BadRequestException } from '@nestjs/common';
import { SettingKey } from '../common/enums';

export interface SettingRule {
  label: string; // shown on the admin page
  unit: string; // "PKR / litre", "%", "hour"
  min: number;
  max: number;
  integer: boolean; // hours must be whole numbers
  group: 'FUEL' | 'FEES' | 'NIGHT' | 'COMMISSION';
}

export const SETTING_RULES: Readonly<Record<SettingKey, SettingRule>> = {
  [SettingKey.FUEL_PRICE_PETROL]: {
    label: 'Petrol price',
    unit: 'PKR / litre',
    min: 50,
    max: 1000,
    integer: false,
    group: 'FUEL',
  },
  [SettingKey.FUEL_PRICE_HIGH_OCTANE]: {
    label: 'High-octane price',
    unit: 'PKR / litre',
    min: 50,
    max: 1000,
    integer: false,
    group: 'FUEL',
  },
  [SettingKey.FUEL_PRICE_DIESEL]: {
    label: 'Diesel price',
    unit: 'PKR / litre',
    min: 50,
    max: 1000,
    integer: false,
    group: 'FUEL',
  },
  [SettingKey.DELIVERY_FEE_PER_KM]: {
    label: 'Fuel delivery fee',
    unit: 'PKR / km',
    min: 0,
    max: 500,
    integer: false,
    group: 'FEES',
  },
  [SettingKey.CANCELLATION_FEE]: {
    label: 'Cancellation fee',
    unit: 'PKR',
    min: 0,
    max: 5000,
    integer: false,
    group: 'FEES',
  },
  [SettingKey.NIGHT_SURCHARGE_PERCENT]: {
    label: 'Night surcharge',
    unit: '%',
    min: 0,
    max: 100,
    integer: false,
    group: 'NIGHT',
  },
  [SettingKey.NIGHT_START_HOUR]: {
    label: 'Night starts at',
    unit: 'hour (0-23)',
    min: 0,
    max: 23,
    integer: true,
    group: 'NIGHT',
  },
  [SettingKey.NIGHT_END_HOUR]: {
    label: 'Night ends at',
    unit: 'hour (0-23)',
    min: 0,
    max: 23,
    integer: true,
    group: 'NIGHT',
  },
  // Capped at 50%: splitEarning() accepts 0-100, but a higher platform
  // share than the provider's own would be a typing mistake
  [SettingKey.PLATFORM_COMMISSION_PERCENT]: {
    label: 'Platform commission',
    unit: '% of the service fee',
    min: 0,
    max: 50,
    integer: false,
    group: 'COMMISSION',
  },
};

// 400 with a clear message if the value breaks the rule; else the value as
// the text stored in the settings table ("265.45", "22")
export function checkSettingValue(key: SettingKey, value: number): string {
  const rule = SETTING_RULES[key];
  if (!Number.isFinite(value)) {
    throw new BadRequestException(`${key} must be a number`);
  }
  if (value < rule.min || value > rule.max) {
    throw new BadRequestException(
      `${rule.label} must be between ${rule.min} and ${rule.max} (${rule.unit})`,
    );
  }
  if (rule.integer && !Number.isInteger(value)) {
    throw new BadRequestException(`${rule.label} must be a whole number`);
  }
  // Money keeps at most 2 decimals (paisa); toFixed(2) then drops ".00"
  return String(Number(value.toFixed(2)));
}
