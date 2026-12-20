import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentSession, Public } from '../session/session.decorators.js';
import type { Session } from '../session/session.types.js';
import { InvitesService } from './invites.service.js';
import type { ReceivedInvite } from './invites.types.js';

@Controller('api/invites/:token')
export class ReceivedInvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Get()
  @Public()
  find(@Param('token', ParseUUIDPipe) token: string): Promise<ReceivedInvite> {
    return this.invites.findReceived(token);
  }

  @Post('accept')
  @HttpCode(204)
  accept(
    @CurrentSession() session: Session,
    @Param('token', ParseUUIDPipe) token: string,
  ): Promise<void> {
    return this.invites.accept(session, token);
  }
}
