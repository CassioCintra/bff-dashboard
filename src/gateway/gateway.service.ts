import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { contextHeaders } from '../common/context/request-context.js';
import {
  ServiceFailureException,
  ServiceRejectionException,
} from '../common/exceptions/gateway.exceptions.js';
import { TooManyRequestsException } from '../common/exceptions/identity.exceptions.js';
import type { Configuration } from '../config/configuration.js';

const TIMEOUT_MILLIS = 10_000;
const DOT_SEGMENTS = ['.', '..'];

const problem = z.union([
  z.object({ detail: z.string() }).transform(({ detail }) => detail),
  z.object({ message: z.string() }).transform(({ message }) => message),
]);

export interface GatewayRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string[];
  query?: Record<string, string | number | undefined>;
  body?: object;
}

@Injectable()
export class GatewayService {
  private readonly logger = new Logger(GatewayService.name);
  private readonly gatewayUrl: string;

  constructor(config: ConfigService<Configuration, true>) {
    this.gatewayUrl = config.get('gatewayUrl', { infer: true });
  }

  async request<T = void>(request: GatewayRequest, token?: string): Promise<T> {
    const url = this.address(request);
    const description = `method=${request.method}, path=${url.pathname}`;
    this.logger.log(`Calling service [${description}]`);
    const { status, text } = await this.send(url, request, token, description);
    if (status >= 200 && status < 300) {
      this.logger.log(`Service answered [${description}, status=${status}]`);
      return (text ? JSON.parse(text) : undefined) as T;
    }
    if (status === 429) throw new TooManyRequestsException(1);
    if (status === 401 || status < 400 || status >= 500) {
      this.logger.error(`Service failed [${description}, status=${status}]`);
      throw new ServiceFailureException();
    }
    this.logger.warn(`Service refused [${description}, status=${status}]`);
    throw new ServiceRejectionException(this.reason(text), status);
  }

  private address({ path, query = {} }: GatewayRequest): URL {
    if (path.some((segment) => DOT_SEGMENTS.includes(segment))) {
      throw new BadRequestException('The address is invalid.');
    }
    const url = new URL(
      `/${path.map(encodeURIComponent).join('/')}`,
      this.gatewayUrl,
    );
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(name, String(value));
    }
    return url;
  }

  private async send(
    url: URL,
    { method, body }: GatewayRequest,
    token: string | undefined,
    description: string,
  ): Promise<{ status: number; text: string }> {
    try {
      const response = await fetch(url, {
        method,
        headers: {
          ...contextHeaders(),
          ...(token && { Authorization: `Bearer ${token}` }),
          ...(body && { 'Content-Type': 'application/json' }),
        },
        body: body && JSON.stringify(body),
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MILLIS),
      });
      return { status: response.status, text: await response.text() };
    } catch (error) {
      const { message, cause } = error as Error;
      const reason = (cause as { code?: string } | undefined)?.code ?? message;
      this.logger.error(
        `Service unreachable [${description}, reason=${reason}]`,
      );
      throw new ServiceFailureException();
    }
  }

  private reason(text: string): string {
    try {
      return problem.parse(JSON.parse(text));
    } catch {
      return 'The service refused the request.';
    }
  }
}
