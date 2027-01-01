import { ArgumentsHost, Catch } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Response } from 'express';
import { TooManyRequestsException } from './too-many-requests.js';

/** Diz ao cliente, no cabeçalho `Retry-After`, quando pode voltar a tentar. */
@Catch(TooManyRequestsException)
export class RetryAfterFilter extends BaseExceptionFilter {
  override catch(error: TooManyRequestsException, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse<Response>()
      .setHeader('Retry-After', String(error.retryAfterSeconds));
    super.catch(error, host);
  }
}
