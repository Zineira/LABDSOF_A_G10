import { Injectable } from '@nestjs/common';

/** Uma sugestão que o vigilante validou, com o código do caso que vai no aviso (US-14). */
export type ValidatedSuggestion = {
  suggestionId: string;
  caseCode: string;
  lostReportId: string;
  foundItemId: string;
};

/**
 * Onde o balcão procura a sugestão validada pelo código do caso (US-20). As sugestões
 * são da F4 (US-14, #44): quando existirem, a F4 dá a implementação e o módulo dos
 * casos passa a usá-la em vez da provisória.
 */
export abstract class ValidatedSuggestions {
  /** `null` se não houver nenhuma sugestão validada com esse código. */
  abstract findByCaseCode(
    caseCode: string,
  ): Promise<ValidatedSuggestion | null>;
}

/**
 * Provisória, até à US-14 (F4): ainda não há sugestões validadas, por isso nenhum
 * código existe. Os testes trocam-na por uma com dados (regra 3 das fatias).
 */
@Injectable()
export class NoValidatedSuggestions implements ValidatedSuggestions {
  findByCaseCode(): Promise<ValidatedSuggestion | null> {
    return Promise.resolve(null);
  }
}
