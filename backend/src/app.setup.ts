// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { securityHeaders } from './common/security-headers';
import { parseCorsOrigins } from './config/cors-origins';
import { CorsIoAdapter } from './notifications/cors-io.adapter';
import { UPLOADS_DIR, UPLOADS_URL_PREFIX } from './uploads/uploads.constants';

// Day 6: the settings that every copy of the app needs, in ONE place.
// main.ts (the real server) and test/app.e2e-spec.ts (the end-to-end
// tests) both call it, so the tests check exactly what users get:
// the same /api prefix, validation rules and (Day 13) security headers.
// NestExpressApplication = the Express version of the app, which can also
// serve static files (useStaticAssets).
export function configureApp(app: NestExpressApplication) {
  // Day 13: the websites allowed to call us, from CORS_ORIGINS in .env
  const origins = parseCorsOrigins(
    app.get(ConfigService).get<string>('CORS_ORIGINS'),
  );

  // Every route starts with /api, e.g. /api/health
  app.setGlobalPrefix('api');

  // Day 13: helmet security headers on every response (see the file).
  // Registered BEFORE the static files below, so uploads get them too.
  app.use(securityHeaders(origins));

  // Day 3: uploaded documents are served as static files from backend/uploads,
  // e.g. http://localhost:4000/uploads/provider-<uuid>.pdf (no /api prefix).
  // The names are random UUIDs, so a file cannot be guessed; no folder
  // listing and no hidden files. (Day 13: moved here from main.ts; the
  // nosniff header now comes from helmet.)
  app.useStaticAssets(UPLOADS_DIR, {
    prefix: UPLOADS_URL_PREFIX,
    index: false,
    dotfiles: 'deny',
  });

  // CORS: the browser only lets these origins read our answers.
  // credentials: true = the browser may send the Authorization header.
  // Day 13: moved here from main.ts, and the list now comes from .env.
  app.enableCors({ origin: origins, credentials: true });

  // Day 13: Socket.io (live updates) allows the same origins
  app.useWebSocketAdapter(new CorsIoAdapter(app, origins));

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
  return app;
}
