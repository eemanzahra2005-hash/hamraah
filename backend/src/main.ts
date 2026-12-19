// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

// Swagger groups (the @ApiTags of the controllers), in this order
const SWAGGER_TAGS: [string, string][] = [
  ['Health', 'Is the API (and the database) up?'],
  ['Auth', 'Register, login, refresh, logout (JWT)'],
  ['Users', 'My profile; ADMIN: all users'],
  ['Emergency Contacts', 'Up to 3 people who get the SOS text'],
  ['Vehicle Specs', 'Public car and bike catalogue'],
  ['Vehicles', 'CUSTOMER: my cars and bikes'],
  ['Service Types', 'The 5 services and their base prices'],
  ['Partners', 'Petrol pumps and workshops'],
  ['Providers', 'Riders, mechanics, tow drivers; nearby search'],
  ['Admin', 'ADMIN: approvals, requests, dashboard'],
  ['Requests', 'Quote, book, dispatch, job steps, OTP'],
  ['Tracking', 'Public tracking link for family'],
  // Day 9: provider location, route + ETA, demo simulation
  ['Live tracking', 'Provider GPS, route + ETA, demo simulation'],
  ['Payments', 'Pay a request, cash, refunds'],
  ['Wallet', 'CUSTOMER: balance and top-up'],
  ['Earnings', 'Provider and partner earnings'],
  ['Reviews', 'Stars and comments after a job'],
  ['Leaderboard', 'Rankings and badges'],
  ['Invoices', 'PDF invoice of a job'],
  ['Fuel receipts', 'Receipt photo OCR check'],
  ['Notifications', 'My notifications (bell icon)'],
  ['Weather', 'Public fog / rain / wind / smog alerts'],
  ['SOS', 'Emergency button; ADMIN: SOS list'],
  ['AI', 'Voice sentence -> booking form'],
  // Day 12: dashboard photo -> warning lights (ML service on its own port)
  ['Warning lights', 'CUSTOMER: scan a dashboard photo, light guide, history'],
];

async function bootstrap() {
  // NestExpressApplication: the Express version of the app, which can
  // serve static files (useStaticAssets, in app.setup.ts)
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  // The /api prefix, the global ValidationPipe (Day 6) and, Day 13,
  // helmet, CORS from .env and the /uploads files: all in app.setup.ts,
  // so the e2e tests use exactly the same settings
  configureApp(app);

  // Swagger: interactive API docs at /api/docs, with an "Authorize" button for JWT tokens.
  // addBearerAuth() defines the "bearer" scheme; @ApiBearerAuth() on a controller
  // makes Swagger send "Authorization: Bearer <token>" for its routes.
  const swaggerBuilder = new DocumentBuilder()
    .setTitle('Hamraah API')
    .setDescription(
      'AI-Powered On-Demand Fuel & Roadside Assistance Platform.\n\n' +
        'To try protected routes: call POST /api/auth/login (demo password Demo@123), ' +
        'copy the accessToken, click "Authorize" and paste it (without "Bearer ").\n\n' +
        'Day 5: payments, wallet, earnings, reviews, leaderboard, PDF invoices, fuel receipt OCR ' +
        'and notifications. Live updates use Socket.io on the same port: connect with ' +
        '{ auth: { token: "<accessToken>" } } and listen for request:status, offer:new, ' +
        'provider:location, payment:updated and notification:new. Without a socket, poll ' +
        'GET /api/requests/:id and GET /api/notifications/me.\n\n' +
        'Day 6: weather alerts, SOS (admins also receive sos:new and sos:resolved on the socket) ' +
        'and the voice intent (Gemini, or offline keyword rules).\n\n' +
        'Day 12: dashboard warning lights. POST /api/warning-lights/scan sends the photo to the ' +
        'Python ML service (ML_SERVICE_URL); 503 means the detector is offline or not trained yet.',
    )
    .setVersion('1.0');
  // Day 6: the groups in the order of a booking, each with one line of help
  for (const [name, description] of SWAGGER_TAGS) {
    swaggerBuilder.addTag(name, description);
  }
  const swaggerConfig = swaggerBuilder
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
