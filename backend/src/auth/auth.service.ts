// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { Role } from '../common/enums';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  ACCOUNT_DISABLED_MESSAGE,
  BCRYPT_ROUNDS,
  fingerprint,
  INVALID_LOGIN_MESSAGE,
  REFRESH_TOKEN_TTL_SECONDS,
} from './auth.constants';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload } from './interfaces/auth-user.interface';

// What register, login and refresh send back to the frontend
export interface AuthSession {
  user: User;
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number; // seconds until the access token expires
}

// Hash of a random value, made once at startup. When the email is unknown we
// still run bcrypt.compare against it, so "unknown email" takes as long as
// "wrong password" and response times do not reveal which emails exist.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(randomUUID(), BCRYPT_ROUNDS);

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  // POST /api/auth/register: new accounts are always CUSTOMERs
  async register(dto: RegisterDto): Promise<AuthSession> {
    if (await this.usersService.findByEmail(dto.email)) {
      throw new ConflictException('An account with this email already exists');
    }

    // Never store the plain password: only its bcrypt hash (salt included)
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.usersService.create({
      name: dto.name,
      email: dto.email,
      phone: dto.phone,
      city: dto.city,
      passwordHash,
      role: Role.CUSTOMER,
    });

    // Log the new customer in straight away
    return this.createSession(user);
  }

  // POST /api/auth/login
  async login(dto: LoginDto): Promise<AuthSession> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);

    // bcrypt.compare hashes the typed password with the stored salt and
    // compares the result. Unknown email -> compare with the dummy hash.
    const passwordMatches = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || !passwordMatches) {
      throw new UnauthorizedException(INVALID_LOGIN_MESSAGE); // 401
    }

    // Checked AFTER the password, so only the real owner learns the account is blocked
    if (!user.isActive) {
      throw new ForbiddenException(ACCOUNT_DISABLED_MESSAGE); // 403
    }

    return this.createSession(user);
  }

  // POST /api/auth/refresh: swap a valid refresh token for a NEW pair of tokens
  async refresh({ refreshToken }: RefreshTokenDto): Promise<AuthSession> {
    // 1. Signature and expiry, checked with the REFRESH secret
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }

    // 2. It must be the user's CURRENT refresh token. After logout the stored
    //    hash is null, and after every refresh it changes (token rotation),
    //    so an old or stolen refresh token is refused.
    const user = await this.usersService.findByIdWithRefreshHash(payload.sub);
    const isCurrentToken =
      !!user?.refreshTokenHash &&
      (await bcrypt.compare(fingerprint(refreshToken), user.refreshTokenHash));
    if (!user || !isCurrentToken) {
      throw new UnauthorizedException(
        'Your session has ended. Please log in again.',
      );
    }
    if (!user.isActive) {
      throw new ForbiddenException(ACCOUNT_DISABLED_MESSAGE);
    }

    return this.createSession(user);
  }

  // POST /api/auth/logout: forget the refresh token, so it can no longer be used.
  // The access token is stateless and simply expires within 15 minutes.
  async logout(userId: string) {
    await this.usersService.setRefreshTokenHash(userId, null);
    return { message: 'Logged out successfully' };
  }

  // GET /api/auth/me: the logged-in user, read fresh from the database
  async me(userId: string): Promise<User> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  // Signs both tokens and stores a bcrypt hash of the refresh token
  private async createSession(user: User): Promise<AuthSession> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    // Two different secrets: an access token cannot be used to refresh,
    // and a refresh token cannot be used to call the API.
    // jwtid: a random id, so every refresh token is unique.
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: REFRESH_TOKEN_TTL_SECONDS,
        jwtid: randomUUID(),
      }),
    ]);

    // Only a HASH of the refresh token is saved. If the database leaked,
    // the attacker still could not use the stored value as a token.
    const refreshTokenHash = await bcrypt.hash(
      fingerprint(refreshToken),
      BCRYPT_ROUNDS,
    );
    await this.usersService.setRefreshTokenHash(user.id, refreshTokenHash);

    return {
      user, // passwordHash / refreshTokenHash are removed by @Exclude in User
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    };
  }
}
