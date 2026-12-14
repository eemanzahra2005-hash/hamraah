// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PartnersModule } from '../partners/partners.module';
import { ProvidersModule } from '../providers/providers.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    // UsersService is needed to find and create users
    UsersModule,
    // Day 3: partner / provider registration creates their business / profile
    PartnersModule,
    ProvidersModule,
    // JwtService signs and verifies tokens. The secrets come from .env and are
    // passed on each call (access and refresh tokens use different secrets).
    // global: true = the global JwtAuthGuard in AppModule can inject JwtService too.
    JwtModule.register({ global: true }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
