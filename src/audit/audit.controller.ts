import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { CurrentSession } from '../session/session.decorators.js';
import type { Session } from '../session/session.types.js';
import { AuditService } from './audit.service.js';
import type { AuditEvent, AuditEventPage } from './audit.types.js';
import {
  type ListAuditEventsDto,
  listAuditEventsSchema,
} from './dto/list-audit-events.dto.js';

@Controller('api/workspaces/:workspaceId/audit-events')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Query({ schema: listAuditEventsSchema }) filter: ListAuditEventsDto,
  ): Promise<AuditEventPage> {
    return this.audit.list(session, workspaceId, filter);
  }

  @Get(':eventId')
  find(
    @CurrentSession() session: Session,
    @Param('workspaceId', ParseUUIDPipe) workspaceId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<AuditEvent> {
    return this.audit.find(session, workspaceId, eventId);
  }
}
