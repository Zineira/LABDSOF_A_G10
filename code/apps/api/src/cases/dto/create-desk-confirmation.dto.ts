import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const DECISIONS = ['APPROVED', 'REJECTED'] as const;
export const IDENTITY_CHECKS = ['ISEP_CARD', 'ID_DOCUMENT', 'OTHER'] as const;

/**
 * A decisão do vigilante sobre a posse (US-21, balcao.md). Com aviso, vem o código do
 * caso; sem aviso, o objeto e, se a pessoa o tiver, o registo de perda. As regras entre
 * campos estão em desk-decision.ts.
 */
export class CreateDeskConfirmationDto {
  /** Com aviso: o código que a pessoa mostra no balcão (US-17). */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  caseCode?: string;

  /** Sem aviso: o objeto do inventário. */
  @IsOptional()
  @IsUUID()
  foundItemId?: string;

  /** Sem aviso: o registo de perda da pessoa, se o tiver. */
  @IsOptional()
  @IsUUID()
  lostReportId?: string;

  @IsIn(DECISIONS)
  result: (typeof DECISIONS)[number];

  /** Obrigatório ao rejeitar (regra 12). Não sai no evento nem nos logs. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  rejectionReason?: string;

  /**
   * Obrigatório ao aprovar. Só o tipo de verificação: não há campo para o número do
   * documento (US-21).
   */
  @IsOptional()
  @IsIn(IDENTITY_CHECKS)
  identityCheck?: (typeof IDENTITY_CHECKS)[number];
}
