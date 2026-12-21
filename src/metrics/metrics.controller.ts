import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '../session/session.decorators.js';
import { registry } from './request-metrics.js';

@Public()
@Controller('metrics')
export class MetricsController {
  @Get()
  @Header('Content-Type', registry.contentType)
  metrics(): Promise<string> {
    return registry.metrics();
  }
}
