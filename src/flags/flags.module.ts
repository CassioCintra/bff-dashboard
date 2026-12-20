import { Module } from '@nestjs/common';
import { GatewayModule } from '../gateway/gateway.module.js';
import { FlagsController } from './flags.controller.js';
import { FlagsService } from './flags.service.js';

@Module({
  imports: [GatewayModule],
  controllers: [FlagsController],
  providers: [FlagsService],
})
export class FlagsModule {}
