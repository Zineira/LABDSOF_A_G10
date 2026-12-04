import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { LostItemsService } from './lost-items.service.js';

/** As perdas de quem tem a sessão, com o estado (US-06). */
@Controller('me/lost-items')
export class MyLostItemsController {
  constructor(private readonly lostItems: LostItemsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.lostItems.listMine(user);
  }
}
