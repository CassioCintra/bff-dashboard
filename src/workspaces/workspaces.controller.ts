import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentSession } from '../session/session.decorators.js';
import type { Session } from '../session/session.types.js';
import {
  type CreateWorkspaceDto,
  createWorkspaceSchema,
} from './dto/create-workspace.dto.js';
import { WorkspacesService } from './workspaces.service.js';
import type { UserWorkspace, Workspace } from './workspaces.types.js';

@Controller('api/workspaces')
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  list(@CurrentSession() session: Session): Promise<UserWorkspace[]> {
    return this.workspaces.list(session);
  }

  @Post()
  create(
    @CurrentSession() session: Session,
    @Body({ schema: createWorkspaceSchema }) body: CreateWorkspaceDto,
  ): Promise<Workspace> {
    return this.workspaces.create(session, body);
  }

  @Post(':workspaceId/access')
  @HttpCode(204)
  registerAccess(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
  ): Promise<void> {
    return this.workspaces.registerAccess(session, workspaceId);
  }
}
