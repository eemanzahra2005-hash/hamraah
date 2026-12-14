// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import * as fs from 'node:fs';
import * as path from 'node:path';

// Request lines are saved to backend/logs/app.log
const LOG_DIR = path.join(process.cwd(), 'logs');
const LOG_FILE = path.join(LOG_DIR, 'app.log');

// Middleware runs before the route handler for every request.
// It prints "METHOD URL STATUS - TIMEms" to the console and appends the
// same line (with a timestamp) to logs/app.log using Node's fs module.
@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  constructor() {
    // Make sure the logs folder exists (recursive: no error if it is already there)
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }

  use(req: Request, res: Response, next: NextFunction) {
    const start = Date.now();

    // 'finish' fires after the response has been sent, so the status code is known
    res.on('finish', () => {
      const ms = Date.now() - start;
      const line = `${req.method} ${req.originalUrl} ${res.statusCode} - ${ms}ms`;
      this.logger.log(line);

      // appendFile is asynchronous, so writing the log never slows down the response
      const fileLine = `[${new Date().toISOString()}] ${line}\n`;
      fs.appendFile(LOG_FILE, fileLine, (err) => {
        if (err) {
          this.logger.error(`Could not write to app.log: ${err.message}`);
        }
      });
    });

    // Pass the request on to the next middleware / controller
    next();
  }
}
