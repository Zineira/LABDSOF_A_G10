import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { CasesService } from './cases.service.js';

// Só o vigilante: o caso mostra os detalhes privados do objeto (balcao.md, doc 05).
@Roles('GUARD')
@Controller('cases')
export class CasesController {
  constructor(private readonly cases: CasesService) {}

  /** Sem aviso, a partir de um objeto do inventário (US-20). */
  @Get('without-notice/:foundItemId')
  openWithoutNotice(
    @Param('foundItemId', ParseUUIDPipe) foundItemId: string,
    @CurrentUser() guard: AuthUser,
  ) {
    return this.cases.openWithoutNotice(foundItemId, guard);
  }

  /** Com aviso, pelo código do caso (US-20). */
  @Get(':caseCode')
  open(@Param('caseCode') caseCode: string, @CurrentUser() guard: AuthUser) {
    return this.cases.open(caseCode, guard);
  }
}
