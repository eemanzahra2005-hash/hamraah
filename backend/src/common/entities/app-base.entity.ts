// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  CreateDateColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

// Every entity extends this class, so every table gets:
// - a UUID primary key (hard to guess, unlike 1, 2, 3...)
// - createdAt / updatedAt, filled in automatically by TypeORM
export abstract class AppBaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
