import { HttpException, HttpStatus } from '@nestjs/common';

/** 429 com o tempo de espera, que o `RetryAfterFilter` põe no cabeçalho `Retry-After`. */
export class TooManyRequestsException extends HttpException {
  constructor(
    message: string,
    readonly retryAfterSeconds: number,
  ) {
    super(
      { statusCode: 429, message, error: 'Too Many Requests' },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
