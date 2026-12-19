// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Decorators such as @Type store their information with Reflect.metadata.
// Nest loads this library for the app; importing it here makes the file
// work on its own too (in a unit test, or before Nest has started).
import 'reflect-metadata';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  Min,
  ValidateIf,
  validateSync,
} from 'class-validator';
import { ROUTING_PROVIDERS } from '../routing/routing.constants';
import { isValidOrigin, parseCorsOrigins } from './cors-origins';

// Day 13: ENV VALIDATION AT STARTUP.
// ConfigModule.forRoot({ validate: validateEnv }) calls validateEnv() ONCE,
// with everything from backend/.env plus the real environment variables.
// A missing or wrong value stops the server straight away with a list of
// what to fix, instead of a confusing error later (e.g. "password
// authentication failed" at the first query, or a crash at the first login).
//
// The rules are written like a request DTO: a class with class-validator
// decorators. It is the same idea as the global ValidationPipe, but for the
// settings instead of a request body.

// "  OSRM " -> "osrm", so the check matches how the app reads the value
const trimLower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export const NODE_ENVS = ['development', 'production', 'test'] as const;

class EnvironmentVariables {
  // Jest sets "test"; a real server should set "production"
  @IsOptional()
  @IsIn(NODE_ENVS)
  NODE_ENV?: string;

  // ---------- PostgreSQL (required) ----------
  @IsString()
  @IsNotEmpty()
  DB_HOST: string;

  // Everything in .env is text: @Type turns "5432" into the number 5432
  // first, then the number rules run on it
  @Type(() => Number)
  @IsInt({ message: 'DB_PORT must be a whole number, e.g. 5432' })
  @Min(1)
  @Max(65535)
  DB_PORT: number;

  @IsString()
  @IsNotEmpty()
  DB_USERNAME: string;

  // May be empty (a local PostgreSQL without a password), but must be there
  @IsString({
    message: 'DB_PASSWORD is missing (it may be empty: DB_PASSWORD=)',
  })
  DB_PASSWORD: string;

  @IsString()
  @IsNotEmpty()
  DB_NAME: string;

  // ---------- JWT (required) ----------
  @IsString()
  @IsNotEmpty()
  JWT_ACCESS_SECRET: string;

  @IsString()
  @IsNotEmpty()
  JWT_REFRESH_SECRET: string;

  // ---------- Optional settings ----------
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'PORT must be a whole number, e.g. 4000' })
  @Min(1)
  @Max(65535)
  PORT?: number;

  @IsOptional()
  @Transform(trimLower)
  @IsIn(ROUTING_PROVIDERS)
  ROUTING_PROVIDER?: string;

  // "true" or "false" (empty = false). Before Day 13 a typo such as "yes"
  // silently meant "off"; now the server says so.
  @IsOptional()
  @Transform(trimLower)
  @IsIn(['true', 'false', ''])
  DEMO_MODE?: string;

  // Empty = the warning-light detector is switched off (Day 12)
  @ValidateIf((env: EnvironmentVariables) => !!env.ML_SERVICE_URL)
  @IsUrl(
    {
      require_tld: false,
      require_protocol: true,
      protocols: ['http', 'https'],
    },
    { message: 'ML_SERVICE_URL must be a URL such as http://localhost:8000' },
  )
  ML_SERVICE_URL?: string;
}

// Rules that class-validator cannot express on ONE field: they compare two
// values, depend on NODE_ENV, or check every item of a comma list.
function crossFieldProblems(
  env: EnvironmentVariables,
  raw: Record<string, unknown>,
) {
  const problems: string[] = [];

  // With the same secret, a REFRESH token would also be accepted as an
  // ACCESS token (both are signed and checked with that one key)
  if (
    env.JWT_ACCESS_SECRET &&
    env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET
  ) {
    problems.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
  }

  // A real server needs real secrets: long, random, not the example value
  if (env.NODE_ENV === 'production') {
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
      const secret = env[key] ?? '';
      if (secret.length < 32 || secret.includes('change_me')) {
        problems.push(
          `${key} must be a random string of at least 32 characters in production (see .env.example)`,
        );
      }
    }
  }

  // Every item of CORS_ORIGINS must be scheme://host[:port]
  if (typeof raw.CORS_ORIGINS === 'string') {
    for (const origin of parseCorsOrigins(raw.CORS_ORIGINS)) {
      if (!isValidOrigin(origin)) {
        problems.push(
          `CORS_ORIGINS: "${origin}" is not an origin such as http://localhost:5173 (no path)`,
        );
      }
    }
  }
  return problems;
}

export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  // plain object -> class instance, so the decorators can run on it
  const env = plainToInstance(EnvironmentVariables, config);
  // Other variables (PATH, HOME, ...) are not in the class and are ignored
  const errors = validateSync(env);

  const problems = [
    ...errors.flatMap((error) => Object.values(error.constraints ?? {})),
    ...crossFieldProblems(env, config),
  ];
  if (problems.length > 0) {
    throw new Error(
      `Invalid settings in backend/.env:\n  - ${problems.join('\n  - ')}\n` +
        'Compare your .env with backend/.env.example.',
    );
  }
  // Return the ORIGINAL values: the app keeps reading them as text,
  // exactly as before (e.g. config.get('DEMO_MODE') === 'true')
  return config;
}
