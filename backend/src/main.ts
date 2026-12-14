// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Every route starts with /api, e.g. /api/health
  app.setGlobalPrefix('api');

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

  // Allow the React frontend (Vite dev server) to call this API from the browser
  app.enableCors({ origin: 'http://localhost:5173', credentials: true });

  // Swagger: interactive API docs at /api/docs, with an "Authorize" button for JWT tokens.
  // addBearerAuth() defines the "bearer" scheme; @ApiBearerAuth() on a controller
  // makes Swagger send "Authorization: Bearer <token>" for its routes.
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Hamraah API')
    .setDescription(
      'AI-Powered On-Demand Fuel & Roadside Assistance Platform.\n\n' +
        'To try protected routes: call POST /api/auth/login (demo password Demo@123), ' +
        'copy the accessToken, click "Authorize" and paste it (without "Bearer ").',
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
}
void bootstrap();
