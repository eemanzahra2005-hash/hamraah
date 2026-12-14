// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Exclude } from 'class-transformer';
import { Column, Entity } from 'typeorm';
import { AppBaseEntity } from '../../common/entities/app-base.entity';
import { Role } from '../../common/enums';

// One row per account. The role decides what the person can do:
// CUSTOMER, PROVIDER (field worker), PARTNER (pump/workshop owner) or ADMIN.
@Entity('users')
export class User extends AppBaseEntity {
  @Column({ type: 'varchar', length: 100 })
  name: string;

  // unique: true also creates a unique index, so two accounts cannot share an email
  @Column({ type: 'varchar', length: 150, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  // bcrypt hash, never the plain password.
  // select: false = normal find() queries do not return this column.
  // @Exclude = even when it IS loaded (at login), the global
  // ClassSerializerInterceptor removes it from every JSON response.
  @Exclude()
  @Column({ type: 'varchar', select: false })
  passwordHash: string;

  // bcrypt hash of the user's current refresh token (Day 2).
  // null = logged out, so no refresh token is accepted.
  @Exclude()
  @Column({ type: 'varchar', nullable: true, select: false })
  refreshTokenHash: string | null;

  @Column({ type: 'enum', enum: Role, default: Role.CUSTOMER })
  role: Role;

  @Column({ type: 'varchar', length: 50, default: 'Islamabad' })
  city: string;

  // Admin can block an account by setting this to false
  @Column({ type: 'boolean', default: true })
  isActive: boolean;
}
