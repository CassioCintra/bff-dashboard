import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { SkipCsrf } from '../csrf/skip-csrf.decorator.js';
import { CurrentSession, Public } from '../session/session.decorators.js';
import type { Session } from '../session/session.types.js';
import { InvitesService } from './invites.service.js';
import type { AcceptedInvite, ReceivedInvite } from './invites.types.js';
import {
  type InviteTokenDto,
  inviteTokenSchema,
} from './dto/invite-token.dto.js';

@Controller('api/invites')
export class ReceivedInvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post('info')
  @HttpCode(200)
  @Public()
  @SkipCsrf()
  find(
    @Body({ schema: inviteTokenSchema }) body: InviteTokenDto,
  ): Promise<ReceivedInvite> {
    return this.invites.findReceived(body.token);
  }

  @Post('accept')
  @HttpCode(200)
  accept(
    @CurrentSession() session: Session,
    @Body({ schema: inviteTokenSchema }) body: InviteTokenDto,
  ): Promise<AcceptedInvite> {
    return this.invites.accept(session, body.token);
  }
}
