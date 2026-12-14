// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { SettingKey } from '../common/enums';
import { Setting } from './entities/setting.entity';

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(Setting)
    private readonly settingsRepo: Repository<Setting>,
  ) {}

  findAll() {
    return this.settingsRepo.find({ order: { key: 'ASC' } });
  }

  // Read a numeric setting, e.g. getNumber(SettingKey.FUEL_PRICE_PETROL) -> 265.45
  async getNumber(key: SettingKey): Promise<number> {
    const values = await this.getNumbers([key]);
    return values[key];
  }

  // Day 4: several numeric settings in ONE query (SQL "key IN (...)"), e.g.
  // the pricing strategy needs the fuel prices and the night hours together.
  async getNumbers<K extends SettingKey>(
    keys: K[],
  ): Promise<Record<K, number>> {
    const rows = await this.settingsRepo.findBy({ key: In(keys) });
    const values = {} as Record<K, number>;
    for (const key of keys) {
      const row = rows.find((setting) => setting.key === key);
      const value = Number(row?.value);
      // A missing or broken setting is a server problem (500), not the
      // user's mistake. The message says how to fix it.
      if (!row || !Number.isFinite(value)) {
        throw new InternalServerErrorException(
          `Setting ${key} is missing or not a number. Run "npm run seed" to add it.`,
        );
      }
      values[key] = value;
    }
    return values;
  }
}
