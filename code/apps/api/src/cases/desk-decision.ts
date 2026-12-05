import { BadRequestException } from '@nestjs/common';
import type {
  CreateDeskConfirmationDto,
  IDENTITY_CHECKS,
} from './dto/create-desk-confirmation.dto.js';

type IdentityCheck = (typeof IDENTITY_CHECKS)[number];

/** O caso sobre o qual se decide: pelo código do aviso, ou pelo objeto, sem aviso. */
export type CaseRef =
  | { withoutNotice: false; caseCode: string }
  | { withoutNotice: true; foundItemId: string; lostReportId: string | null };

/** O que o vigilante decidiu, já com os campos que cada resultado exige. */
export type Decision =
  | { result: 'APPROVED'; identityCheck: IdentityCheck }
  | {
      result: 'REJECTED';
      rejectionReason: string;
      identityCheck: IdentityCheck | null;
    };

/**
 * As regras entre campos da decisão no balcão (US-21, balcao.md). Os tipos e os
 * tamanhos já vêm validados pelo DTO; aqui fica o que depende de mais do que um campo.
 * Lança 400 com uma mensagem para o vigilante.
 *
 * - Com aviso vem só o código do caso; sem aviso, o objeto e, se houver, a perda.
 * - Aprovar exige saber como se confirmou a identidade e não leva motivo.
 * - Rejeitar exige motivo (regra 12). A identidade é opcional: pode ter sido
 *   confirmada e as respostas não baterem certo.
 */
export function readDecision(dto: CreateDeskConfirmationDto): {
  caseRef: CaseRef;
  decision: Decision;
} {
  return { caseRef: readCaseRef(dto), decision: readResult(dto) };
}

function readCaseRef(dto: CreateDeskConfirmationDto): CaseRef {
  if (dto.caseCode && dto.foundItemId) {
    throw new BadRequestException(
      'Indica o código do caso ou o objeto, não os dois',
    );
  }
  if (dto.caseCode) {
    if (dto.lostReportId) {
      throw new BadRequestException(
        'Com aviso, a perda já vem do caso: não se indica o registo de perda',
      );
    }
    return { withoutNotice: false, caseCode: dto.caseCode };
  }
  if (dto.foundItemId) {
    return {
      withoutNotice: true,
      foundItemId: dto.foundItemId,
      lostReportId: dto.lostReportId ?? null,
    };
  }
  throw new BadRequestException(
    'Indica o código do caso (com aviso) ou o objeto (sem aviso)',
  );
}

function readResult(dto: CreateDeskConfirmationDto): Decision {
  if (dto.result === 'APPROVED') {
    if (!dto.identityCheck) {
      throw new BadRequestException(
        'Para aprovar, indica como foi confirmada a identidade',
      );
    }
    if (dto.rejectionReason) {
      throw new BadRequestException('O motivo só se indica ao rejeitar');
    }
    return { result: 'APPROVED', identityCheck: dto.identityCheck };
  }
  if (!dto.rejectionReason) {
    throw new BadRequestException('Para rejeitar, indica o motivo');
  }
  return {
    result: 'REJECTED',
    rejectionReason: dto.rejectionReason,
    identityCheck: dto.identityCheck ?? null,
  };
}
