import { BadRequestException } from '@nestjs/common';
import { readDecision } from './desk-decision.js';
import type { CreateDeskConfirmationDto } from './dto/create-desk-confirmation.dto.js';

const ITEM = '11111111-1111-4111-8111-111111111111';
const REPORT = '22222222-2222-4222-8222-222222222222';

const approve = (
  fields: Partial<CreateDeskConfirmationDto> = {},
): CreateDeskConfirmationDto => ({
  foundItemId: ITEM,
  result: 'APPROVED',
  identityCheck: 'ISEP_CARD',
  ...fields,
});

const reject = (
  fields: Partial<CreateDeskConfirmationDto> = {},
): CreateDeskConfirmationDto => ({
  foundItemId: ITEM,
  result: 'REJECTED',
  rejectionReason: 'Não soube dizer o que tinha dentro',
  ...fields,
});

/** A mensagem do 400, ou `null` se a decisão for válida. */
function refusal(dto: CreateDeskConfirmationDto): string | null {
  try {
    readDecision(dto);
    return null;
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (error as BadRequestException).message;
  }
}

describe('readDecision', () => {
  describe('the case', () => {
    it('comes from the case code, with notice', () => {
      const { caseRef } = readDecision(
        approve({ foundItemId: undefined, caseCode: 'K7Q-4MZ' }),
      );
      expect(caseRef).toEqual({ withoutNotice: false, caseCode: 'K7Q-4MZ' });
    });

    it('comes from the item without notice, with or without a lost report', () => {
      expect(readDecision(approve()).caseRef).toEqual({
        withoutNotice: true,
        foundItemId: ITEM,
        lostReportId: null,
      });
      expect(readDecision(approve({ lostReportId: REPORT })).caseRef).toEqual({
        withoutNotice: true,
        foundItemId: ITEM,
        lostReportId: REPORT,
      });
    });

    it('rejects a decision with both the case code and the item', () => {
      expect(refusal(approve({ caseCode: 'K7Q-4MZ' }))).toMatch(/não os dois/);
    });

    it('rejects a decision without the case code or the item', () => {
      expect(refusal(approve({ foundItemId: undefined }))).toMatch(
        /código do caso \(com aviso\) ou o objeto \(sem aviso\)/,
      );
    });

    it('rejects a lost report next to the case code, which already has one', () => {
      expect(
        refusal(
          approve({
            foundItemId: undefined,
            caseCode: 'K7Q-4MZ',
            lostReportId: REPORT,
          }),
        ),
      ).toMatch(/a perda já vem do caso/);
    });
  });

  describe('approving', () => {
    it('keeps how the identity was confirmed', () => {
      expect(readDecision(approve()).decision).toEqual({
        result: 'APPROVED',
        identityCheck: 'ISEP_CARD',
      });
    });

    it('rejects an approval without how the identity was confirmed', () => {
      expect(refusal(approve({ identityCheck: undefined }))).toMatch(
        /como foi confirmada a identidade/,
      );
    });

    it('rejects an approval with a reason, which is only for rejecting', () => {
      expect(refusal(approve({ rejectionReason: 'Engano' }))).toMatch(
        /só se indica ao rejeitar/,
      );
    });
  });

  describe('rejecting', () => {
    it('keeps the reason, and the identity check when there was one', () => {
      expect(readDecision(reject()).decision).toEqual({
        result: 'REJECTED',
        rejectionReason: 'Não soube dizer o que tinha dentro',
        identityCheck: null,
      });
      expect(
        readDecision(reject({ identityCheck: 'ID_DOCUMENT' })).decision,
      ).toMatchObject({ identityCheck: 'ID_DOCUMENT' });
    });

    it('rejects a rejection without a reason (rule 12)', () => {
      expect(refusal(reject({ rejectionReason: undefined }))).toMatch(
        /indica o motivo/,
      );
    });
  });
});
