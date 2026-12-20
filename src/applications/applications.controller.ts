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
import { ApplicationsService } from './applications.service.js';
import type {
  Application,
  ApplicationCredentials,
} from './applications.types.js';
import {
  type CreateApplicationDto,
  createApplicationSchema,
} from './dto/create-application.dto.js';

@Controller('api/workspaces/:workspaceId/applications')
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  list(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
  ): Promise<Application[]> {
    return this.applications.list(session, workspaceId);
  }

  @Post()
  create(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body({ schema: createApplicationSchema }) body: CreateApplicationDto,
  ): Promise<ApplicationCredentials> {
    return this.applications.create(session, workspaceId, body);
  }

  @Post(':applicationId/secret')
  @HttpCode(200)
  renewSecret(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ): Promise<ApplicationCredentials> {
    return this.applications.renewSecret(session, workspaceId, applicationId);
  }

  @Delete(':applicationId')
  @HttpCode(204)
  revoke(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ): Promise<void> {
    return this.applications.revoke(session, workspaceId, applicationId);
  }
}
