import { Body, Controller, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { DeskConfirmationsService } from './desk-confirmations.service.js';
import { CreateDeskConfirmationDto } from './dto/create-desk-confirmation.dto.js';

// Só o vigilante decide a posse no balcão (balcao.md, doc 05).
@Roles('GUARD')
@Controller('desk-confirmations')
export class DeskConfirmationsController {
  constructor(private readonly confirmations: DeskConfirmationsService) {}

  /** Aprova ou rejeita a posse, com ou sem aviso (US-21). */
  @Post()
  decide(
    @Body() dto: CreateDeskConfirmationDto,
    @CurrentUser() guard: AuthUser,
  ) {
    return this.confirmations.decide(dto, guard);
  }
}
