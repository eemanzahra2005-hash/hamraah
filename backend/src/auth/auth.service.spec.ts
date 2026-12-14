// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Unit tests for AuthService. No database and no real JWT secret are needed:
// UsersService, JwtService and ConfigService are replaced by jest mocks.
import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { Role } from '../common/enums';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  fingerprint,
  INVALID_LOGIN_MESSAGE,
} from './auth.constants';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';

describe('AuthService', () => {
  let service: AuthService;

  // jest.fn() = a fake function: the test decides what it returns
  // and can check afterwards how it was called.
  const usersService = {
    findByEmail: jest.fn(),
    findByEmailWithPassword: jest.fn(),
    findByIdWithRefreshHash: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    setRefreshTokenHash: jest.fn(),
  };
  const jwtService = { signAsync: jest.fn(), verifyAsync: jest.fn() };
  const config = { getOrThrow: jest.fn((key: string) => `test-${key}`) };

  // A fake user row with a real bcrypt hash of "Demo@123"
  // (4 rounds instead of 10 keeps the test fast)
  const ayesha = {
    id: 'user-1',
    name: 'Ayesha Khan',
    email: 'ayesha@hamraah.pk',
    role: Role.CUSTOMER,
    isActive: true,
    passwordHash: bcrypt.hashSync('Demo@123', 4),
  };

  const registerDto: RegisterDto = {
    name: 'Sara Ahmed',
    email: 'sara@example.com',
    phone: '03001234567',
    password: 'Hamraah2026',
    city: 'Islamabad',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    // The fake JwtService returns a different string for each secret
    jwtService.signAsync.mockImplementation(
      (_payload: object, options: { secret: string }) =>
        Promise.resolve(
          options.secret === 'test-JWT_ACCESS_SECRET'
            ? 'fake-access-token'
            : 'fake-refresh-token',
        ),
    );

    // A testing module with the real AuthService and the fake dependencies
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  describe('register', () => {
    it('throws 409 Conflict when the email is already registered', async () => {
      usersService.findByEmail.mockResolvedValue(ayesha);

      await expect(service.register(registerDto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(usersService.create).not.toHaveBeenCalled();
    });

    it('creates a CUSTOMER and stores a bcrypt hash, not the password', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      usersService.create.mockImplementation((data: Partial<User>) =>
        Promise.resolve({ id: 'new-user', isActive: true, ...data }),
      );

      const session = await service.register(registerDto);

      const saved = usersService.create.mock.calls[0][0] as User;
      expect(saved.role).toBe(Role.CUSTOMER);
      expect(saved.passwordHash).not.toBe(registerDto.password);
      expect(
        await bcrypt.compare(registerDto.password, saved.passwordHash),
      ).toBe(true);
      expect(session.accessToken).toBe('fake-access-token');
    });
  });

  describe('login', () => {
    it('throws 401 Unauthorized for a wrong password', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue(ayesha);

      const attempt = service.login({
        email: 'ayesha@hamraah.pk',
        password: 'Wrong@123',
      });
      await expect(attempt).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(attempt).rejects.toThrow(INVALID_LOGIN_MESSAGE);
      expect(usersService.setRefreshTokenHash).not.toHaveBeenCalled();
    });

    it('gives the SAME 401 message for an unknown email', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@hamraah.pk', password: 'Demo@123' }),
      ).rejects.toThrow(INVALID_LOGIN_MESSAGE);
    });

    it('throws 403 Forbidden for a deactivated account', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue({
        ...ayesha,
        isActive: false,
      });

      await expect(
        service.login({ email: 'ayesha@hamraah.pk', password: 'Demo@123' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('returns an access and a refresh token for the right password', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue(ayesha);

      const session = await service.login({
        email: 'ayesha@hamraah.pk',
        password: 'Demo@123',
      });

      expect(session).toMatchObject({
        accessToken: 'fake-access-token',
        refreshToken: 'fake-refresh-token',
        tokenType: 'Bearer',
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      });
      // The access token carries the user id (sub), email and role
      expect(jwtService.signAsync).toHaveBeenCalledWith(
        { sub: 'user-1', email: 'ayesha@hamraah.pk', role: Role.CUSTOMER },
        expect.objectContaining({
          secret: 'test-JWT_ACCESS_SECRET',
          expiresIn: ACCESS_TOKEN_TTL_SECONDS,
        }),
      );
    });

    it('stores only a bcrypt hash of the refresh token', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue(ayesha);

      await service.login({ email: 'ayesha@hamraah.pk', password: 'Demo@123' });

      const [userId, storedHash] = usersService.setRefreshTokenHash.mock
        .calls[0] as [string, string];
      expect(userId).toBe('user-1');
      expect(storedHash).not.toContain('fake-refresh-token');
      expect(
        await bcrypt.compare(fingerprint('fake-refresh-token'), storedHash),
      ).toBe(true);
    });
  });

  describe('refresh and logout', () => {
    it('refuses a refresh token after logout (stored hash is null)', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 'user-1' });
      usersService.findByIdWithRefreshHash.mockResolvedValue({
        ...ayesha,
        refreshTokenHash: null,
      });

      await expect(
        service.refresh({ refreshToken: 'fake-refresh-token' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('logout clears the stored refresh token hash', async () => {
      await service.logout('user-1');
      expect(usersService.setRefreshTokenHash).toHaveBeenCalledWith(
        'user-1',
        null,
      );
    });
  });
});
