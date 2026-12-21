import type { LoggerService } from '@nestjs/common';
import { requestContext } from '../context/request-context.js';
import { traceIdOf } from '../../tracing/tracing.js';

const CONTROL_CHARACTERS = /\p{Cc}+/gu;

export class AppLogger implements LoggerService {
  log(message: unknown, context?: string): void {
    this.write('INFO', message, context);
  }

  warn(message: unknown, context?: string): void {
    this.write('WARN', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.write('DEBUG', message, context);
  }

  error(message: unknown, stack?: string, context?: string): void {
    this.write('ERROR', message, context);
    if (stack) process.stdout.write(`${stack}\n`);
  }

  private write(level: string, message: unknown, context = 'Application') {
    const time = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const current = requestContext.current();
    process.stdout.write(
      `${time} [${current?.correlator ?? ''}] [${traceIdOf(current?.trace)}] ${level.padEnd(5)} ${context} - ${singleLine(message)}\n`,
    );
  }
}

function singleLine(message: unknown): string {
  return String(message).replace(CONTROL_CHARACTERS, ' ');
}
