import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { CurrentSession } from '../session/session.decorators.js';
import type { Session } from '../session/session.types.js';
import { MembersService } from './members.service.js';
import type { Member } from './members.types.js';
import { type ChangeRoleDto, changeRoleSchema } from './dto/change-role.dto.js';

@Controller('api/workspaces/:workspaceId/members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
  ): Promise<Member[]> {
    return this.members.list(session, workspaceId);
  }

  @Patch(':userId/role')
  @HttpCode(204)
  changeRole(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('userId') userId: string,
    @Body({ schema: changeRoleSchema }) body: ChangeRoleDto,
  ): Promise<void> {
    return this.members.changeRole(session, workspaceId, userId, body);
  }

  @Delete(':userId')
  @HttpCode(204)
  remove(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('userId') userId: string,
  ): Promise<void> {
    return this.members.remove(session, workspaceId, userId);
  }
}
