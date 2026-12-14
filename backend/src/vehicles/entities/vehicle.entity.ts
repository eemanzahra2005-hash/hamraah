// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { User } from '../../users/entities/user.entity';
import { VehicleSpec } from './vehicle-spec.entity';

// A customer's own car or bike
@Entity('vehicles')
export class Vehicle extends AppBaseEntity {
  // Many-to-one: a customer can have many vehicles.
  // CASCADE: if the user is deleted, their vehicles are deleted too.
  // @JoinColumn names the foreign key column "ownerId" ...
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner: User;

  // ... and this exposes the same column as a plain field, so the ownership
  // check is just "vehicle.ownerId === userId" without loading the whole user.
  @Column({ type: 'uuid' })
  ownerId: string;

  // Many-to-one: many vehicles can be the same catalogue model
  @ManyToOne(() => VehicleSpec, { nullable: false })
  spec: VehicleSpec;

  @Column({ type: 'int' })
  year: number;

  @Column({ type: 'varchar', length: 20, unique: true })
  plateNumber: string;

  @Column({ type: 'varchar', length: 30 })
  colour: string;
}
