import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { GatewayService } from './gateway.service.js';
import { WorkspaceGatewayService } from './workspace-gateway.service.js';
import { WorkspaceTokenService } from './workspace-token.service.js';

@Module({
  imports: [IdentityModule, RedisModule],
  providers: [GatewayService, WorkspaceGatewayService, WorkspaceTokenService],
  exports: [GatewayService, WorkspaceGatewayService],
})
export class GatewayModule {}
