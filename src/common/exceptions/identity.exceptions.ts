import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

export class InvalidCredentialsException extends UnauthorizedException {
  constructor() {
    super('The username or password is incorrect.');
  }
}

export class TooManyRequestsException extends HttpException {
  constructor(
    readonly retryAfterSeconds: number,
    message = 'Too many requests. Try again later.',
  ) {
    super(message, HttpStatus.TOO_MANY_REQUESTS);
  }
}

export class TooManyLoginAttemptsException extends TooManyRequestsException {
  constructor(retryAfterSeconds: number) {
    super(retryAfterSeconds, 'Too many login attempts. Try again later.');
  }
}

export class WorkspaceDeniedException extends ForbiddenException {
  constructor() {
    super('You are not a member of this workspace.');
  }
}

export class IdentityUnavailableException extends ServiceUnavailableException {
  constructor() {
    super('The login service is not available.');
  }
}

export class RenewalRejectedException extends UnauthorizedException {
  constructor() {
    super('The session can no longer be renewed.');
  }
}
