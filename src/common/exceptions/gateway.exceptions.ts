import { HttpException, ServiceUnavailableException } from '@nestjs/common';

export class ServiceRejectionException extends HttpException {}

export class ServiceFailureException extends ServiceUnavailableException {
  constructor() {
    super('The service is not available.');
  }
}
