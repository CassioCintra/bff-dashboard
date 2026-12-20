import { Module } from '@nestjs/common';
import { GatewayModule } from '../gateway/gateway.module.js';
import { InvitesController } from './invites.controller.js';
import { ReceivedInvitesController } from './received-invites.controller.js';
import { InvitesService } from './invites.service.js';

@Module({
  imports: [GatewayModule],
  controllers: [InvitesController, ReceivedInvitesController],
  providers: [InvitesService],
})
export class InvitesModule {}
