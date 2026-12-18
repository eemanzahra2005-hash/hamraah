// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { ServiceCode, WarningSeverity } from '../../common/enums';
import { User } from '../../users/entities/user.entity';
import type { BoundingBox } from '../ml-service.interface';

// One light as it was found and explained at the time of the scan
export interface ScanDetection {
  class: string; // the model's class name
  key: string; // our light, e.g. COOLANT_TEMPERATURE (UNKNOWN if not matched)
  name: string;
  severity: WarningSeverity;
  confidence: number;
  box: BoundingBox;
}

// Day 12: one dashboard photo a customer scanned. The PHOTO itself is not
// kept (privacy, disk space): only what was found in it.
@Entity('warning_scans')
// "My history": WHERE customerId = ? ORDER BY createdAt DESC
@Index(['customerId', 'createdAt'])
export class WarningScan extends AppBaseEntity {
  // Many-to-one: a customer has many scans. CASCADE: deleting the account
  // deletes its scans too.
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customerId' })
  customer: User;

  @Column({ type: 'uuid' })
  customerId: string;

  // jsonb: a list of objects in ONE column. The detections are always read
  // together with their scan and never searched one by one, so a separate
  // table would only add joins.
  @Column({ type: 'jsonb', default: () => "'[]'" })
  detections: ScanDetection[];

  // The worst light on the photo; null = no light found
  @Column({ type: 'enum', enum: WarningSeverity, nullable: true })
  severity: WarningSeverity | null;

  // What the "Book this service" button offered
  @Column({ type: 'enum', enum: ServiceCode, nullable: true })
  suggestedService: ServiceCode | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  explanation: string | null;

  // Who wrote the explanation: 'gemini' or 'rules'
  @Column({ type: 'varchar', length: 10, nullable: true })
  explanationProvider: string | null;

  @Column({ type: 'int' })
  imageWidth: number;

  @Column({ type: 'int' })
  imageHeight: number;
}
