// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ArgumentsHost,
  BadRequestException,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AllExceptionsFilter,
  GENERIC_SERVER_ERROR,
} from './all-exceptions.filter';

// Day 13: what the client sees when something fails
describe('AllExceptionsFilter', () => {
  // A fake Express request/response: records the status and the JSON body
  const run = (exception: unknown, nodeEnv?: string) => {
    const config = { get: () => nodeEnv } as unknown as ConfigService;
    const filter = new AllExceptionsFilter(config);
    const sent: { status?: number; body?: Record<string, unknown> } = {};
    const response = {
      status(code: number) {
        sent.status = code;
        return this;
      },
      json(body: Record<string, unknown>) {
        sent.body = body;
      },
    };
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/api/test' }),
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;
    filter.catch(exception, host);
    return sent;
  };

  // The filter logs 5xx errors with their stack: keep the test output quiet
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('an unexpected error: 500, a generic message, and NO stack trace in the body', () => {
    const error = new TypeError(
      "Cannot read properties of undefined (reading 'id')",
    );
    const { status, body } = run(error);
    expect(status).toBe(500);
    expect(Object.keys(body ?? {}).sort()).toEqual([
      'message',
      'path',
      'statusCode',
      'timestamp',
    ]);
    expect(body?.message).toBe(GENERIC_SERVER_ERROR);
    expect(JSON.stringify(body)).not.toContain('TypeError');
    expect(JSON.stringify(body)).not.toContain('.ts:');
  });

  it('a 4xx keeps its message (the user must know what to fix)', () => {
    const { status, body } = run(
      new BadRequestException(['name is too short']),
    );
    expect(status).toBe(400);
    expect(body?.message).toEqual(['name is too short']);
  });

  it('development: our own 500 shows its message (it says how to fix it)', () => {
    const error = new InternalServerErrorException('Setting X is missing');
    expect(run(error, 'development').body?.message).toBe(
      'Setting X is missing',
    );
  });

  it('production: the same 500 hides its internal details', () => {
    const error = new InternalServerErrorException('Setting X is missing');
    const { status, body } = run(error, 'production');
    expect(status).toBe(500);
    expect(body?.message).toBe(GENERIC_SERVER_ERROR);
  });

  it('production: a 503 keeps its friendly text for the user', () => {
    const error = new ServiceUnavailableException('The detector is offline');
    expect(run(error, 'production').body?.message).toBe(
      'The detector is offline',
    );
  });
});
