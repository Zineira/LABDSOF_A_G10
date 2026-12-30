import {
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { LostCancellationService } from './lost-cancellation.service.js';

@Controller('lost-items')
export class LostCancellationController {
  constructor(private readonly cancellation: LostCancellationService) {}

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.cancellation.cancel(id, user);
  }
}
