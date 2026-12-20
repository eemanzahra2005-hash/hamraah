// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DeepPartial, Repository } from 'typeorm';
import { BCRYPT_ROUNDS } from '../auth/auth.constants';
import { Paginated } from '../common/dto/pagination-query.dto';
import { Role } from '../common/enums';
import { countBy, sortSpec } from '../common/list-tools';
import { ChangePasswordDto } from './dto/change-password.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { User } from './entities/user.entity';

// UI round "professional tables": ?sort= name -> column (whitelist in QueryUsersDto)
const USER_SORT_SQL: Record<string, string> = {
  createdAt: 'user.createdAt',
  name: 'user.name',
  email: 'user.email',
  role: 'user.role',
};

@Injectable()
export class UsersService {
  // Dependency injection: Nest creates the TypeORM repository and passes it in
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
  ) {}

  // ---------- Used by AuthService and JwtAuthGuard ----------

  findById(id: string) {
    return this.usersRepo.findOneBy({ id });
  }

  findByEmail(email: string) {
    return this.usersRepo.findOneBy({ email: email.toLowerCase() });
  }

  // Used by login. passwordHash has select: false,
  // so it must be added to the query explicitly.
  findByEmailWithPassword(email: string) {
    return this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: email.toLowerCase() })
      .getOne();
  }

  // Used by refresh: loads the hidden refreshTokenHash column
  findByIdWithRefreshHash(id: string) {
    return this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.refreshTokenHash')
      .where('user.id = :id', { id })
      .getOne();
  }

  create(data: DeepPartial<User>) {
    return this.usersRepo.save(this.usersRepo.create(data));
  }

  // null = logged out (no refresh token is accepted any more)
  async setRefreshTokenHash(id: string, refreshTokenHash: string | null) {
    await this.usersRepo.update(id, { refreshTokenHash });
  }

  // ---------- Profile of the logged-in user ----------

  async getProfile(id: string) {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  // PATCH /api/users/me: only name, phone and city (see UpdateProfileDto)
  async updateProfile(id: string, dto: UpdateProfileDto) {
    const user = await this.getProfile(id);
    if (dto.name !== undefined) user.name = dto.name;
    if (dto.phone !== undefined) user.phone = dto.phone;
    if (dto.city !== undefined) user.city = dto.city;
    return this.usersRepo.save(user);
  }

  // PATCH /api/users/me/password
  async changePassword(id: string, dto: ChangePasswordDto) {
    const user = await this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id })
      .getOne();
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // The old password must be right, so someone who finds an unlocked
    // phone cannot take over the account by changing the password.
    // 400 (not 401): the user IS logged in, only this form field is wrong.
    if (!(await bcrypt.compare(dto.oldPassword, user.passwordHash))) {
      throw new BadRequestException('Old password is incorrect');
    }
    if (dto.oldPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from the old password',
      );
    }

    // Save the new hash and clear the refresh token: other devices that
    // are logged in must log in again with the new password.
    await this.usersRepo.update(id, {
      passwordHash: await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS),
      refreshTokenHash: null,
    });
    return {
      message: 'Password changed. Please log in again on your other devices.',
    };
  }

  // ---------- ADMIN only ----------

  // GET /api/users?role=&search=&page=&limit=
  async findAll(query: QueryUsersDto): Promise<Paginated<User>> {
    const { page, limit, role, search, sort, order } = query;

    const qb = this.usersRepo.createQueryBuilder('user');
    if (search) {
      // :search is a bound parameter, so the text is never pasted into the
      // SQL itself (no SQL injection). ILIKE = case-insensitive LIKE.
      qb.andWhere(
        '(user.name ILIKE :search OR user.email ILIKE :search OR user.phone ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    // UI round "professional tables": users per role for the role chips,
    // with the search box applied but not the role filter itself
    const counts = await countBy(qb, 'user.role', Object.values(Role));
    if (role) {
      qb.andWhere('user.role = :role', { role });
    }

    // UI round: the column header the admin clicked (whitelisted by the
    // DTO), then the id so equal names keep one stable order
    const { expression, direction } = sortSpec(
      USER_SORT_SQL,
      sort,
      order,
      'user.createdAt',
    );
    qb.orderBy(expression, direction)
      .addOrderBy('user.id', 'ASC')
      .skip((page - 1) * limit) // rows of the earlier pages
      .take(limit);

    // One call returns this page's rows AND the total number of matches
    const [data, total] = await qb.getManyAndCount();
    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      counts,
    };
  }

  // PATCH /api/users/:id/status
  async setStatus(adminId: string, id: string, isActive: boolean) {
    // Stops the only admin from locking themselves out by mistake
    if (id === adminId && !isActive) {
      throw new BadRequestException('You cannot deactivate your own account');
    }

    const user = await this.getProfile(id);
    user.isActive = isActive;
    await this.usersRepo.save(user);

    // A deactivated user is also logged out: the refresh token stops working,
    // and JwtAuthGuard rejects the access token on the very next request.
    if (!isActive) {
      await this.setRefreshTokenHash(id, null);
    }
    return user;
  }
}
