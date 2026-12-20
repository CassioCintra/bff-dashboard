import { Injectable } from '@nestjs/common';
import { WorkspaceGatewayService } from '../gateway/workspace-gateway.service.js';
import type { Session } from '../session/session.types.js';
import type { ListAuditEventsDto } from './dto/list-audit-events.dto.js';
import type { AuditEvent, AuditEventPage } from './audit.types.js';

@Injectable()
export class AuditService {
  constructor(private readonly gateway: WorkspaceGatewayService) {}

  list(
    session: Session,
    workspaceId: string,
    filter: ListAuditEventsDto,
  ): Promise<AuditEventPage> {
    return this.gateway.request<AuditEventPage>(session, workspaceId, {
      method: 'GET',
      path: ['audit', 'events'],
      query: { ...filter, sort: 'occurredAt,desc' },
    });
  }

  find(
    session: Session,
    workspaceId: string,
    eventId: string,
  ): Promise<AuditEvent> {
    return this.gateway.request<AuditEvent>(session, workspaceId, {
      method: 'GET',
      path: ['audit', 'events', eventId],
    });
  }
}
