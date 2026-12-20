import { Injectable } from '@nestjs/common';
import { WorkspaceGatewayService } from '../gateway/workspace-gateway.service.js';
import type { Session } from '../session/session.types.js';
import type { CreateFlagDto } from './dto/create-flag.dto.js';
import type { FlagStateDto } from './dto/flag-state.dto.js';
import type { ListFlagsDto } from './dto/list-flags.dto.js';
import type { UpdateFlagDto } from './dto/update-flag.dto.js';
import type { Flag } from './flags.types.js';

@Injectable()
export class FlagsService {
  constructor(private readonly gateway: WorkspaceGatewayService) {}

  list(
    session: Session,
    workspaceId: string,
    filter: ListFlagsDto,
  ): Promise<Flag[]> {
    return this.gateway.request<Flag[]>(session, workspaceId, {
      method: 'GET',
      path: ['flags', 'flags'],
      query: filter,
    });
  }

  create(
    session: Session,
    workspaceId: string,
    body: CreateFlagDto,
  ): Promise<Flag> {
    return this.gateway.request<Flag>(session, workspaceId, {
      method: 'POST',
      path: ['flags', 'flags'],
      body: { ...body, type: 'BOOLEAN' },
    });
  }

  update(
    session: Session,
    workspaceId: string,
    flagName: string,
    body: UpdateFlagDto,
  ): Promise<Flag> {
    return this.gateway.request<Flag>(session, workspaceId, {
      method: 'PATCH',
      path: ['flags', 'flags', flagName],
      body,
    });
  }

  setState(
    session: Session,
    workspaceId: string,
    flagName: string,
    environment: string,
    body: FlagStateDto,
  ): Promise<Flag> {
    return this.gateway.request<Flag>(session, workspaceId, {
      method: 'PUT',
      path: ['flags', 'flags', flagName, 'environments', environment],
      body,
    });
  }

  remove(
    session: Session,
    workspaceId: string,
    flagName: string,
  ): Promise<void> {
    return this.gateway.request(session, workspaceId, {
      method: 'DELETE',
      path: ['flags', 'flags', flagName],
    });
  }
}
