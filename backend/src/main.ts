// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { FRONTEND_ORIGIN } from './notifications/realtime.constants';
import { UPLOADS_DIR, UPLOADS_URL_PREFIX } from './uploads/uploads.constants';

async function bootstrap() {
  // NestExpressApplication: the Express version of the app, which can
  // serve static files (useStaticAssets below)
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  // Every route starts with /api, e.g. /api/health
  app.setGlobalPrefix('api');

  // Day 3: uploaded documents are served as static files from backend/uploads,
  // e.g. http://localhost:4000/uploads/provider-<uuid>.pdf (no /api prefix).
  // The names are random UUIDs, so a file cannot be guessed; no folder
  // listing, no hidden files, and nosniff stops the browser from treating
  // a file as a different type than the one we checked.
  app.useStaticAssets(UPLOADS_DIR, {
    prefix: UPLOADS_URL_PREFIX,
    index: false,
    dotfiles: 'deny',
    setHeaders: (res: { setHeader: (name: string, value: string) => void }) =>
      res.setHeader('X-Content-Type-Options', 'nosniff'),
  });

  // Global ValidationPipe: checks every DTO before it reaches a controller
  // - whitelist: removes fields that are not in the DTO
  // - forbidNonWhitelisted: returns 400 if unknown fields are sent
  // - transform: converts plain JSON / query strings into DTO class instances
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Allow the React frontend (Vite dev server) to call this API from the browser.
  // Day 5: the same origin is allowed by the Socket.io gateway (one constant).
  app.enableCors({ origin: FRONTEND_ORIGIN, credentials: true });

  // Swagger: interactive API docs at /api/docs, with an "Authorize" button for JWT tokens.
  // addBearerAuth() defines the "bearer" scheme; @ApiBearerAuth() on a controller
  // makes Swagger send "Authorization: Bearer <token>" for its routes.
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Hamraah API')
    .setDescription(
      'AI-Powered On-Demand Fuel & Roadside Assistance Platform.\n\n' +
        'To try protected routes: call POST /api/auth/login (demo password Demo@123), ' +
        'copy the accessToken, click "Authorize" and paste it (without "Bearer ").\n\n' +
        'Day 5: payments, wallet, earnings, reviews, leaderboard, PDF invoices, fuel receipt OCR ' +
        'and notifications. Live updates use Socket.io on the same port: connect with ' +
        '{ auth: { token: "<accessToken>" } } and listen for request:status, offer:new, ' +
        'provider:location, payment:updated and notification:new. Without a socket, poll ' +
        'GET /api/requests/:id and GET /api/notifications/me.',
    )
    .setVersion('1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Paste the accessToken from /api/auth/login',
    })
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    // Keep the token after a page refresh, so you do not have to paste it again
    swaggerOptions: { persistAuthorization: true },
  });

  // Port comes from .env (PORT=4000)
  const port = Number(config.get<string>('PORT') ?? 4000);
  await app.listen(port);

  Logger.log(
    `Hamraah API running on http://localhost:${port}/api`,
    'Bootstrap',
  );
  Logger.log(`Swagger docs on http://localhost:${port}/api/docs`, 'Bootstrap');
  Logger.log(`Socket.io live updates on ws://localhost:${port}`, 'Bootstrap');
}
void bootstrap();
