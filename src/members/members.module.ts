import { Module } from '@nestjs/common';
import { GatewayModule } from '../gateway/gateway.module.js';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';

@Module({
  imports: [GatewayModule],
  controllers: [MembersController],
  providers: [MembersService],
})
export class MembersModule {}
