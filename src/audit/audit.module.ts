import { Module } from '@nestjs/common';
import { GatewayModule } from '../gateway/gateway.module.js';
import { AuditController } from './audit.controller.js';
import { AuditService } from './audit.service.js';

@Module({
  imports: [GatewayModule],
  controllers: [AuditController],
  providers: [AuditService],
})
export class AuditModule {}
