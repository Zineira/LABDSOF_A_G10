import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { RejectSuggestionDto } from './dto/reject-suggestion.dto.js';
import { SuggestionsService } from './suggestions.service.js';

// Só o vigilante e o administrador: o dono nunca vê sugestões, só o aviso depois da validação.
@Roles('GUARD', 'ADMIN')
@Controller('match-suggestions')
export class SuggestionsController {
  constructor(private readonly suggestions: SuggestionsService) {}

  @Get()
  queue() {
    return this.suggestions.queue();
  }

  @Post(':id/validate')
  @HttpCode(200)
  validate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.suggestions.validate(id, user);
  }

  @Post(':id/reject')
  @HttpCode(204)
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectSuggestionDto,
    @CurrentUser() user: AuthUser,
  ): Promise<void> {
    await this.suggestions.reject(id, user, dto.reason);
  }
}
