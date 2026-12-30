import { Global, Module } from '@nestjs/common';
import { AuditController } from './audit.controller.js';
import { AuditService } from './audit.service.js';

// F2: auditoria das ações sensíveis (US-03). Global, porque todas as fatias registam
// nela: a portaria, o balcão e os limites contra abuso (US-23).
@Global()
@Module({
  controllers: [AuditController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
