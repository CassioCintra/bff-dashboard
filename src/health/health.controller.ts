import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { RedisService } from '../redis/redis.service.js';
import { Public } from '../session/session.decorators.js';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly redis: RedisService) {}

  @Get()
  async status(): Promise<{ status: string }> {
    if (await this.redis.isAvailable()) return { status: 'UP' };
    throw new ServiceUnavailableException('Redis is not available.');
  }
}
