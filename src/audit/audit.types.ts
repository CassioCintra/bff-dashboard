export interface AuditEvent {
  id: string;
  source: string;
  action: string;
  actorId: string;
  actorName: string | null;
  resourceId: string;
  payload: Record<string, unknown>;
  occurredAt: string;
  correlator: string | null;
}

export interface AuditEventPage {
  content: AuditEvent[];
  page: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
}
