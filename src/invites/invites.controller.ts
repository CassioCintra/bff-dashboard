import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentSession } from '../session/session.decorators.js';
import type { Session } from '../session/session.types.js';
import { InvitesService } from './invites.service.js';
import type { Invite } from './invites.types.js';
import {
  type CreateInviteDto,
  createInviteSchema,
} from './dto/create-invite.dto.js';

@Controller('api/workspaces/:workspaceId/invites')
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Get()
  list(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
  ): Promise<Invite[]> {
    return this.invites.list(session, workspaceId);
  }

  @Post()
  create(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body({ schema: createInviteSchema }) body: CreateInviteDto,
  ): Promise<Invite> {
    return this.invites.create(session, workspaceId, body);
  }

  @Post(':inviteId/resend')
  @HttpCode(200)
  resend(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ): Promise<Invite> {
    return this.invites.resend(session, workspaceId, inviteId);
  }

  @Delete(':inviteId')
  @HttpCode(204)
  revoke(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ): Promise<void> {
    return this.invites.revoke(session, workspaceId, inviteId);
  }
}
