// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsNumber,
  ValidateNested,
} from 'class-validator';
import { SettingKey } from '../../common/enums';

// One changed setting: { "key": "FUEL_PRICE_PETROL", "value": 270 }
export class SettingValueDto {
  @ApiProperty({ enum: SettingKey, example: SettingKey.FUEL_PRICE_PETROL })
  @IsEnum(SettingKey, {
    message: `key must be one of: ${Object.values(SettingKey).join(', ')}`,
  })
  key: SettingKey;

  // The RANGE of each key (e.g. a fuel price of 50-1000) is checked by
  // checkSettingValue() in the service: one rule table for all keys
  @ApiProperty({ example: 270 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  value: number;
}

// Day 11: body of PATCH /api/admin/settings. Only the CHANGED settings are
// sent; all of them are saved in one transaction (all or nothing).
// @ValidateNested + @Type: class-validator checks every item of the array
// as a SettingValueDto (nested DTO validation).
export class UpdateSettingsDto {
  @ApiProperty({
    type: [SettingValueDto],
    example: [
      { key: SettingKey.FUEL_PRICE_PETROL, value: 270 },
      { key: SettingKey.PLATFORM_COMMISSION_PERCENT, value: 12 },
    ],
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'values must contain at least one setting' })
  @ArrayMaxSize(Object.values(SettingKey).length)
  @ArrayUnique((item: SettingValueDto) => item?.key, {
    message: 'values must not contain the same key twice',
  })
  @ValidateNested({ each: true })
  @Type(() => SettingValueDto)
  values: SettingValueDto[];
}
