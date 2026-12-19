// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { validateEnv } from './env.validation';

// Day 13: the startup check of backend/.env (ConfigModule validate)
describe('validateEnv', () => {
  // A complete, valid development .env
  const valid = (): Record<string, unknown> => ({
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_USERNAME: 'postgres',
    DB_PASSWORD: 'secret',
    DB_NAME: 'hamraah_db',
    JWT_ACCESS_SECRET: 'access-secret',
    JWT_REFRESH_SECRET: 'refresh-secret',
    PORT: '4000',
  });
  // The error message of a failed check ('' if it passed)
  const problemsOf = (env: Record<string, unknown>) => {
    try {
      validateEnv(env);
      return '';
    } catch (error) {
      return (error as Error).message;
    }
  };

  it('accepts a valid .env and returns the values unchanged (still text)', () => {
    const env: Record<string, unknown> = {
      ...valid(),
      PATH: '/usr/bin',
      DEMO_MODE: 'TRUE ',
    };
    expect(validateEnv(env)).toBe(env);
    expect(env.DB_PORT).toBe('5432');
  });

  it('lists EVERY missing required setting in one error', () => {
    const message = problemsOf({ DB_HOST: 'localhost' });
    expect(message).toContain('Invalid settings in backend/.env');
    for (const key of [
      'DB_PORT',
      'DB_USERNAME',
      'DB_PASSWORD',
      'DB_NAME',
      'JWT_ACCESS_SECRET',
      'JWT_REFRESH_SECRET',
    ]) {
      expect(message).toContain(key);
    }
  });

  it('allows an empty DB_PASSWORD, but not a missing one', () => {
    expect(problemsOf({ ...valid(), DB_PASSWORD: '' })).toBe('');
    const env = valid();
    delete env.DB_PASSWORD;
    expect(problemsOf(env)).toContain('DB_PASSWORD is missing');
  });

  it('refuses ports that are not whole numbers from 1 to 65535', () => {
    expect(problemsOf({ ...valid(), PORT: 'four' })).toContain(
      'PORT must be a whole number',
    );
    expect(problemsOf({ ...valid(), DB_PORT: '70000' })).toContain('DB_PORT');
  });

  it('checks the choices: NODE_ENV, ROUTING_PROVIDER, DEMO_MODE', () => {
    expect(problemsOf({ ...valid(), NODE_ENV: 'prod' })).toContain('NODE_ENV');
    expect(problemsOf({ ...valid(), ROUTING_PROVIDER: ' OSRM ' })).toBe('');
    expect(problemsOf({ ...valid(), ROUTING_PROVIDER: 'google' })).toContain(
      'ROUTING_PROVIDER',
    );
    expect(problemsOf({ ...valid(), DEMO_MODE: '' })).toBe('');
    expect(problemsOf({ ...valid(), DEMO_MODE: 'yes' })).toContain('DEMO_MODE');
  });

  it('ML_SERVICE_URL: empty is fine (detector off), otherwise an http(s) URL', () => {
    expect(problemsOf({ ...valid(), ML_SERVICE_URL: '' })).toBe('');
    expect(
      problemsOf({ ...valid(), ML_SERVICE_URL: 'http://localhost:8000' }),
    ).toBe('');
    expect(
      problemsOf({ ...valid(), ML_SERVICE_URL: 'localhost:8000' }),
    ).toContain('ML_SERVICE_URL must be a URL');
  });

  it('CORS_ORIGINS: every item must be an origin without a path', () => {
    expect(
      problemsOf({
        ...valid(),
        CORS_ORIGINS: 'http://localhost:5173,https://hamraah.app',
      }),
    ).toBe('');
    expect(
      problemsOf({ ...valid(), CORS_ORIGINS: 'http://localhost:5173/app' }),
    ).toContain('"http://localhost:5173/app" is not an origin');
  });

  it('the two JWT secrets must differ (a refresh token is not an access token)', () => {
    expect(
      problemsOf({ ...valid(), JWT_REFRESH_SECRET: 'access-secret' }),
    ).toContain('must be different');
  });

  it('production: short or example JWT secrets are refused', () => {
    const production = { ...valid(), NODE_ENV: 'production' };
    expect(problemsOf(production)).toContain('at least 32 characters');
    expect(
      problemsOf({
        ...production,
        JWT_ACCESS_SECRET: 'change_me_' + 'a'.repeat(40),
        JWT_REFRESH_SECRET: 'b'.repeat(40),
      }),
    ).toContain('JWT_ACCESS_SECRET must be a random string');
    expect(
      problemsOf({
        ...production,
        JWT_ACCESS_SECRET: 'a'.repeat(40),
        JWT_REFRESH_SECRET: 'b'.repeat(40),
      }),
    ).toBe('');
  });
});
