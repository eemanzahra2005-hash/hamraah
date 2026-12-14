// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';

// Key/value table for values the admin can change without touching code:
// fuel prices, delivery fee per km, night surcharge and night hours.
@Entity('settings')
export class Setting extends AppBaseEntity {
  // One of SettingKey, e.g. FUEL_PRICE_PETROL
  @Column({ type: 'varchar', length: 50, unique: true })
  key: string;

  // Stored as text so any kind of value fits; read numbers with SettingsService.getNumber()
  @Column({ type: 'varchar', length: 100 })
  value: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  description: string | null;
}
