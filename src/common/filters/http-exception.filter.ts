import { STATUS_CODES } from 'node:http';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TooManyLoginAttemptsException } from '../exceptions/identity.exceptions.js';

const BASE_TYPE_URI = 'https://problems.bff-dashboard.io/';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const { status, detail } = this.describe(error);
    if (status === 500) {
      this.logger.error(
        `Unexpected error [uri=${request.path}]`,
        error instanceof Error ? error.stack : String(error),
      );
    } else {
      this.logger.warn(
        `Request rejected [uri=${request.path}, status=${status}]`,
      );
    }
    if (error instanceof TooManyLoginAttemptsException) {
      http
        .getResponse<Response>()
        .setHeader('Retry-After', error.retryAfterSeconds);
    }
    const title = STATUS_CODES[status] ?? 'Error';
    http
      .getResponse<Response>()
      .status(status)
      .json({
        type: BASE_TYPE_URI + title.toLowerCase().replaceAll(' ', '-'),
        title,
        status,
        detail,
        instance: request.path,
        timestamp: new Date().toISOString(),
      });
  }

  private describe(error: unknown): { status: number; detail: string } {
    if (error instanceof HttpException && error.getStatus() !== 500) {
      return { status: error.getStatus(), detail: error.message };
    }
    return { status: 500, detail: 'An unexpected error occurred.' };
  }
}
