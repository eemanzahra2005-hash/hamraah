// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ClassSerializerInterceptor,
  MiddlewareConsumer,
  Module,
  NestModule,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminModule } from './admin/admin.module';
import { AiModule } from './ai/ai.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { ApprovedGuard } from './auth/guards/approved.guard';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { validateEnv } from './config/env.validation';
import { databaseNameFor } from './database/database-name';
import { EmergencyContactsModule } from './emergency-contacts/emergency-contacts.module';
import { InvoicesModule } from './invoices/invoices.module';
import { LeaderboardModule } from './leaderboard/leaderboard.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PartnersModule } from './partners/partners.module';
import { PaymentsModule } from './payments/payments.module';
import { ProvidersModule } from './providers/providers.module';
import { ReceiptsModule } from './receipts/receipts.module';
import { RequestsModule } from './requests/requests.module';
import { ReviewsModule } from './reviews/reviews.module';
import { ServiceTypesModule } from './service-types/service-types.module';
import { SettingsModule } from './settings/settings.module';
import { SosModule } from './sos/sos.module';
import { UsersModule } from './users/users.module';
import { VehiclesModule } from './vehicles/vehicles.module';
import { WarningLightsModule } from './warning-lights/warning-lights.module';
import { WeatherModule } from './weather/weather.module';

// Root module: connects configuration, the database and all feature modules
@Module({
  imports: [
    // Reads backend/.env once. isGlobal = ConfigService can be injected anywhere.
    // Day 13: validate = check every setting at startup (config/env.validation.ts);
    // a missing or wrong value stops the server with a clear list.
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),

    // PostgreSQL connection. forRootAsync waits for ConfigService (dependency
    // injection) so the values come from .env instead of being hard-coded.
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.getOrThrow<string>('DB_HOST'),
        port: Number(config.getOrThrow<string>('DB_PORT')),
        username: config.getOrThrow<string>('DB_USERNAME'),
        password: config.getOrThrow<string>('DB_PASSWORD'),
        // Day 6: DB_NAME, or DB_NAME_TEST when Jest runs the e2e tests
        // (NODE_ENV=test), so the tests never touch the demo data
        database: databaseNameFor({
          NODE_ENV: config.get<string>('NODE_ENV'),
          DB_NAME: config.get<string>('DB_NAME'),
          DB_NAME_TEST: config.get<string>('DB_NAME_TEST'),
        }),
        // Every entity registered with TypeOrmModule.forFeature() is loaded automatically
        autoLoadEntities: true,
        // DEVELOPMENT ONLY: creates/updates tables to match the entities on startup.
        // In production this would be false and we would use migrations.
        synchronize: true,
      }),
    }),

    // Rate limiting (Day 2): at most 100 requests per minute from one IP address.
    // ttl is in milliseconds. Login and register have a stricter limit (@Throttle).
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 100 }],
      errorMessage: 'Too many requests. Please wait a minute and try again.',
      // Day 5: count HTTP requests only. Socket.io messages have no HTTP
      // request (and no IP in the usual place) for the guard to read.
      skipIf: (context) => context.getType() !== 'http',
    }),

    // Day 4: timers and repeating jobs. DispatchService uses SchedulerRegistry
    // for the 45-second offer timeouts and @Interval for its safety sweep.
    ScheduleModule.forRoot(),

    // Feature modules (one folder each)
    AuthModule,
    UsersModule,
    EmergencyContactsModule,
    VehiclesModule,
    PartnersModule,
    ServiceTypesModule,
    ProvidersModule,
    RequestsModule, // Day 4: quote, booking, dispatch, jobs, tracking
    // Day 5: money, ratings, rankings, documents and live updates
    PaymentsModule, // payments, wallet, earnings and commission
    ReviewsModule, // reviews, rating average, low-rating flag
    LeaderboardModule, // weekly / monthly ranking and badges
    InvoicesModule, // PDF invoices (pdfkit)
    ReceiptsModule, // fuel receipt OCR (tesseract.js)
    NotificationsModule, // notifications + Socket.io gateway
    WeatherModule, // Day 6: fog / smog / rain / wind alerts (Open-Meteo)
    SosModule, // Day 6: SOS button + admin SOS list
    AiModule, // Day 6: voice intent (Gemini or keyword rules)
    WarningLightsModule, // Day 12: dashboard warning-light detector (ML service)
    SettingsModule,
    AdminModule, // Day 3: approvals and dashboard stats
  ],
  controllers: [AppController],
  providers: [
    AppService,

    // Global guards run for EVERY route, in this order:
    // 1. ThrottlerGuard: too many requests from this IP?          -> 429
    // 2. JwtAuthGuard:   valid access token? (skipped for @Public) -> 401
    // 3. RolesGuard:     does the user's role match @Roles(...)?   -> 403
    // 4. ApprovedGuard:  partner/provider approved by an admin?    -> 403
    //                    (only on routes marked @RequireApproved)
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: ApprovedGuard },

    // Every error is returned as { statusCode, message, path, timestamp }
    { provide: APP_FILTER, useClass: AllExceptionsFilter },

    // Turns returned entities into JSON and applies @Exclude(), so
    // passwordHash and refreshTokenHash never leave the server
    { provide: APP_INTERCEPTOR, useClass: ClassSerializerInterceptor },
  ],
})
export class AppModule implements NestModule {
  // Apply LoggerMiddleware to every route.
  // '{*path}' is the wildcard syntax of Nest 11+ (path-to-regexp v8): "any path".
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('{*path}');
  }
}
