import {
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

export class TooManyLoginAttemptsException extends HttpException {
  constructor(readonly retryAfterSeconds: number) {
    super(
      'Too many login attempts. Try again later.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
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
