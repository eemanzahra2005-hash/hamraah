// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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
    const setting = await this.settingsRepo.findOneBy({ key });
    if (!setting) throw new NotFoundException(`Setting ${key} is missing`);
    return Number(setting.value);
  }
}
