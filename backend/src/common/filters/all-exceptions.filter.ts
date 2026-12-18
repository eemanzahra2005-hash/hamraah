// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

// The JSON body of EVERY error response. One fixed shape means the React
// frontend can always show error.message, whatever went wrong.
export interface ErrorResponseBody {
  statusCode: number;
  message: string | string[]; // ValidationPipe sends a list of messages
  path: string;
  timestamp: string;
}

// Global exception filter (registered with APP_FILTER in AppModule).
// @Catch() with no argument = catch every error, not only HttpExceptions.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const { statusCode, message } = this.toStatusAndMessage(exception);

    // Day 12: a 503 we throw on purpose ("the warning-light detector is not
    // trained yet / down, try again later") is expected, not a bug: one
    // warning line, no stack trace.
    if (exception instanceof ServiceUnavailableException) {
      this.logger.warn(
        `${request.method} ${request.originalUrl}: 503 ${exception.message}`,
      );
    }
    // 5xx means a bug on our side: log the full stack trace so it can be fixed.
    // The client only gets a generic message (no internal details leak out).
    else if (statusCode >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} failed`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ErrorResponseBody = {
      statusCode,
      message,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    };
    response.status(statusCode).json(body);
  }

  private toStatusAndMessage(exception: unknown): {
    statusCode: number;
    message: string | string[];
  } {
    // 1. Nest's HTTP exceptions: NotFoundException, UnauthorizedException,
    //    the 400 from ValidationPipe, the 429 from the throttler, ...
    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      const message =
        typeof res === 'string'
          ? res
          : ((res as { message?: string | string[] }).message ??
            exception.message);
      return { statusCode: exception.getStatus(), message };
    }

    // 2. PostgreSQL errors caused by the request, not by a bug.
    //    The services check these cases first; this is the safety net
    //    (e.g. two people registering the same email at the same moment).
    if (exception instanceof QueryFailedError) {
      const code = (exception.driverError as { code?: string } | undefined)
        ?.code;
      if (code === '23505') {
        // unique_violation
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'This record already exists',
        };
      }
      if (code === '23503') {
        // foreign_key_violation
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'This record is linked to other records',
        };
      }
    }

    // 3. Errors from Express itself, e.g. invalid JSON in the body (400)
    //    or a body that is too large (413). They carry their own status.
    const status = (exception as { status?: unknown } | null)?.status;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return {
        statusCode: status,
        message: (exception as Error).message,
      };
    }

    // 4. Anything else is unexpected: 500 with a safe message
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Something went wrong on our side. Please try again.',
    };
  }
}
