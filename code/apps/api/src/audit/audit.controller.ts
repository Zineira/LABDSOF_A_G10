import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { AuditService } from './audit.service.js';
import { ListAuditLogDto } from './dto/list-audit-log.dto.js';

// Só o administrador consulta a auditoria (US-03). Ninguém a altera: não há POST,
// PUT nem DELETE, e a tabela recusa mudanças.
@Roles('ADMIN')
@Controller('audit-log')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(@Query() filters: ListAuditLogDto) {
    return this.audit.list({
      action: filters.action,
      actorId: filters.actorId,
      foundItemId: filters.foundItemId,
      from: filters.from ? new Date(filters.from) : undefined,
      to: filters.to ? new Date(filters.to) : undefined,
    });
  }
}
