import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentSession } from '../session/session.decorators.js';
import type { Session } from '../session/session.types.js';
import { FlagsService } from './flags.service.js';
import type { Flag } from './flags.types.js';
import { type CreateFlagDto, createFlagSchema } from './dto/create-flag.dto.js';
import { type FlagStateDto, flagStateSchema } from './dto/flag-state.dto.js';
import { type ListFlagsDto, listFlagsSchema } from './dto/list-flags.dto.js';
import { type UpdateFlagDto, updateFlagSchema } from './dto/update-flag.dto.js';

@Controller('api/workspaces/:workspaceId/flags')
export class FlagsController {
  constructor(private readonly flags: FlagsService) {}

  @Get()
  list(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query({ schema: listFlagsSchema }) filter: ListFlagsDto,
  ): Promise<Flag[]> {
    return this.flags.list(session, workspaceId, filter);
  }

  @Post()
  create(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Body({ schema: createFlagSchema }) body: CreateFlagDto,
  ): Promise<Flag> {
    return this.flags.create(session, workspaceId, body);
  }

  @Patch(':flagName')
  update(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('flagName') flagName: string,
    @Body({ schema: updateFlagSchema }) body: UpdateFlagDto,
  ): Promise<Flag> {
    return this.flags.update(session, workspaceId, flagName, body);
  }

  @Put(':flagName/environments/:environment')
  setState(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('flagName') flagName: string,
    @Param('environment') environment: string,
    @Body({ schema: flagStateSchema }) body: FlagStateDto,
  ): Promise<Flag> {
    return this.flags.setState(
      session,
      workspaceId,
      flagName,
      environment,
      body,
    );
  }

  @Delete(':flagName')
  @HttpCode(204)
  remove(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('flagName') flagName: string,
  ): Promise<void> {
    return this.flags.remove(session, workspaceId, flagName);
  }
}
