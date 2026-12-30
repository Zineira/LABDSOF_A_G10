import { IsDateString, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { AuditAction } from '../../generated/prisma/client.js';

/** Os filtros da auditoria (US-03). Todos são opcionais. */
export class ListAuditLogDto {
  @IsOptional()
  @IsEnum(AuditAction, { message: 'Ação desconhecida' })
  action?: AuditAction;

  /** Quem fez a ação. */
  @IsOptional()
  @IsUUID('all', { message: 'O utilizador não é válido' })
  actorId?: string;

  /** O objeto tocado. */
  @IsOptional()
  @IsUUID('all', { message: 'O objeto não é válido' })
  foundItemId?: string;

  /** A partir deste instante (ISO 8601). */
  @IsOptional()
  @IsDateString({}, { message: 'A data "de" não é válida' })
  from?: string;

  /** Até este instante, inclusive (ISO 8601). */
  @IsOptional()
  @IsDateString({}, { message: 'A data "até" não é válida' })
  to?: string;
}
