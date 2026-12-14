// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, Index } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { FuelType, Transmission, VehicleType } from '../../common/enums';
import { numericTransformer } from '../../common/transformers/numeric.transformer';

// Catalogue of common Pakistani cars and bikes (seeded from data/vehicle-catalogue.json).
// Knowing the model tells us the fuel type, tank size and tyre size automatically.
@Entity('vehicle_specs')
@Index(['make', 'model'], { unique: true }) // the same model cannot be added twice
export class VehicleSpec extends AppBaseEntity {
  @Column({ type: 'enum', enum: VehicleType })
  type: VehicleType;

  @Column({ type: 'varchar', length: 50 })
  make: string; // e.g. Suzuki

  @Column({ type: 'varchar', length: 50 })
  model: string; // e.g. Mehran

  @Column({ type: 'int' })
  engineCc: number;

  @Column({ type: 'enum', enum: FuelType, default: FuelType.PETROL })
  fuelType: FuelType;

  @Column({ type: 'enum', enum: Transmission, default: Transmission.MANUAL })
  transmission: Transmission;

  // Litres, e.g. 8.5 for a Honda CD 70
  @Column({
    type: 'decimal',
    precision: 5,
    scale: 1,
    transformer: numericTransformer,
  })
  tankCapacity: number;

  @Column({ type: 'varchar', length: 40 })
  tyreSize: string; // e.g. 145/70 R12
}
