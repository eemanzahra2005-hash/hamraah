// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterPartnerDto } from './dto/register-partner.dto';
import { RegisterProviderDto } from './dto/register-provider.dto';
import { RegisterDto } from './dto/register.dto';

// Stricter rate limit for login and register: 5 requests per minute per IP.
// This slows down password guessing (brute force) and fake sign-ups.
// (The default for all other routes is set in AppModule.)
const STRICT_LIMIT = { default: { limit: 5, ttl: 60_000 } };

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle(STRICT_LIMIT)
  @Post('register')
  @ApiOperation({ summary: 'Create a CUSTOMER account and log in' })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'Email is already registered' })
  @ApiTooManyRequestsResponse({ description: 'More than 5 tries a minute' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // Day 3: a petrol pump or workshop owner signs up. Same 5/min limit.
  @Public()
  @Throttle(STRICT_LIMIT)
  @Post('register/partner')
  @ApiOperation({
    summary:
      'Register a petrol pump or workshop (PENDING until an admin approves it)',
  })
  @ApiBadRequestResponse({
    description:
      'Validation failed, e.g. location outside Islamabad/Rawalpindi',
  })
  @ApiConflictResponse({ description: 'Email is already registered' })
  @ApiTooManyRequestsResponse({ description: 'More than 5 tries a minute' })
  registerPartner(@Body() dto: RegisterPartnerDto) {
    return this.authService.registerPartner(dto);
  }

  // Day 3: a field worker signs up (fuel rider, mechanic, tow driver...)
  @Public()
  @Throttle(STRICT_LIMIT)
  @Post('register/provider')
  @ApiOperation({
    summary:
      'Register a provider (PENDING until an admin approves the profile)',
  })
  @ApiBadRequestResponse({
    description: 'Validation failed, or FUEL without an approved petrol pump',
  })
  @ApiNotFoundResponse({ description: 'partnerId does not exist' })
  @ApiConflictResponse({ description: 'Email or CNIC is already registered' })
  @ApiTooManyRequestsResponse({ description: 'More than 5 tries a minute' })
  registerProvider(@Body() dto: RegisterProviderDto) {
    return this.authService.registerProvider(dto);
  }

  @Public()
  @Throttle(STRICT_LIMIT)
  @Post('login')
  @HttpCode(HttpStatus.OK) // POST returns 201 by default; a login creates nothing
  @ApiOperation({ summary: 'Log in: returns an access and a refresh token' })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  @ApiForbiddenResponse({ description: 'Account is deactivated' })
  @ApiTooManyRequestsResponse({ description: 'More than 5 tries a minute' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public() // the access token may already be expired, so no token is needed here
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a new token pair with the refresh token' })
  @ApiUnauthorizedResponse({
    description: 'Refresh token invalid, expired or already used',
  })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log out: the refresh token stops working' })
  logout(@CurrentUser('id') userId: string) {
    return this.authService.logout(userId);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'The user who owns the access token' })
  @ApiUnauthorizedResponse({ description: 'Missing, invalid or expired token' })
  me(@CurrentUser('id') userId: string) {
    return this.authService.me(userId);
  }
}
