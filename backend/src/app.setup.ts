// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { type INestApplication, ValidationPipe } from '@nestjs/common';

// Day 6: the settings that every copy of the app needs, in ONE place.
// main.ts (the real server) and test/app.e2e-spec.ts (the end-to-end
// tests) both call it, so the tests check exactly what users get:
// the same /api prefix and the same validation rules.
export function configureApp(app: INestApplication) {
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
  return app;
}
