import { Injectable, Logger } from '@nestjs/common';
import { WorkspaceGatewayService } from '../gateway/workspace-gateway.service.js';
import type { Session } from '../session/session.types.js';
import type { CreateApplicationDto } from './dto/create-application.dto.js';
import type {
  Application,
  ApplicationCredentials,
} from './applications.types.js';

@Injectable()
export class ApplicationsService {
  private readonly logger = new Logger(ApplicationsService.name);

  constructor(private readonly gateway: WorkspaceGatewayService) {}

  list(session: Session, workspaceId: string): Promise<Application[]> {
    return this.gateway.request<Application[]>(session, workspaceId, {
      method: 'GET',
      path: ['workspaces', workspaceId, 'applications'],
    });
  }

  create(
    session: Session,
    workspaceId: string,
    body: CreateApplicationDto,
  ): Promise<ApplicationCredentials> {
    this.logger.log(
      `Creating application [workspaceId=${workspaceId}, name=${body.name}, userId=${session.user.id}]`,
    );
    return this.gateway.request<ApplicationCredentials>(session, workspaceId, {
      method: 'POST',
      path: ['workspaces', workspaceId, 'applications'],
      body,
    });
  }

  renewSecret(
    session: Session,
    workspaceId: string,
    applicationId: string,
  ): Promise<ApplicationCredentials> {
    this.logger.log(
      `Renewing application secret [workspaceId=${workspaceId}, applicationId=${applicationId}, userId=${session.user.id}]`,
    );
    return this.gateway.request<ApplicationCredentials>(session, workspaceId, {
      method: 'POST',
      path: [
        'workspaces',
        workspaceId,
        'applications',
        applicationId,
        'secret',
      ],
    });
  }

  revoke(
    session: Session,
    workspaceId: string,
    applicationId: string,
  ): Promise<void> {
    this.logger.log(
      `Revoking application [workspaceId=${workspaceId}, applicationId=${applicationId}, userId=${session.user.id}]`,
    );
    return this.gateway.request(session, workspaceId, {
      method: 'DELETE',
      path: ['workspaces', workspaceId, 'applications', applicationId],
    });
  }
}
