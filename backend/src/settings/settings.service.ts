// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { SettingKey } from '../common/enums';
import { Setting } from './entities/setting.entity';
import { checkSettingValue, SETTING_RULES } from './setting-rules';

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

  // ---------- Day 11: the admin's pricing page ----------

  // GET /api/admin/settings: every key in a fixed order (the enum's), the
  // value as a NUMBER, and its rule (label, unit, min, max) for the form
  async findAllForAdmin() {
    const rows = await this.findAll();
    return Object.values(SettingKey).map((key) => {
      const row = rows.find((setting) => setting.key === key);
      return {
        key,
        value: row ? Number(row.value) : null, // null = missing: run the seed
        description: row?.description ?? null,
        updatedAt: row?.updatedAt ?? null,
        rule: SETTING_RULES[key],
      };
    });
  }

  // PATCH /api/admin/settings. EVERY value is checked first, then all are
  // saved in ONE transaction: one bad value saves nothing (no half-changed
  // price list). The pricing strategy reads the table on every quote, so
  // the next quote already uses the new fuel price (no cache to clear).
  // Earnings keep the commission % they were made with (stored per row).
  async updateMany(values: { key: SettingKey; value: number }[]) {
    const checked = values.map(({ key, value }) => ({
      key,
      value: checkSettingValue(key, value), // 400 on a wrong value
    }));
    await this.settingsRepo.manager.transaction(async (manager) => {
      for (const { key, value } of checked) {
        const row = await manager.findOne(Setting, { where: { key } });
        if (row) {
          row.value = value;
          await manager.save(row);
        } else {
          await manager.save(
            manager.create(Setting, {
              key,
              value,
              description: SETTING_RULES[key].label,
            }),
          );
        }
      }
    });
    return this.findAllForAdmin();
  }
}
