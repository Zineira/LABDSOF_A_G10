import { Injectable, Logger } from '@nestjs/common';
import { OllamaService } from '../ollama/ollama.service.js';
import { isSafeQuestion } from '../privacy/personal-data.js';
import {
  detectKind,
  Draft,
  Field,
  FIELDS,
  groundedFields,
  MAX_FIELD_LENGTH,
  Turn,
} from './draft.js';
import {
  DETAILS_EXAMPLES,
  DETAILS_SCHEMA,
  detailsInput,
  detailsPrompt,
  Extraction,
  EXTRACTION_EXAMPLES,
  EXTRACTION_PROMPT,
  EXTRACTION_SCHEMA,
  extractionInput,
} from './prompts.js';
import {
  confirmation,
  CORRECTION_HELP,
  done,
  privacyNote,
  question,
  TIME_AGAIN,
} from './texts.js';
import { parseWhen } from './when.js';
import { parseWhere } from './where.js';

const YES =
  /^(sim|s|confirmo|esta (tudo )?certo|certo|correto|ok|pode ser|isso)[\s.!]*$/;

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Conduz a conversa até ter o tipo, o objeto, o local, a hora e os detalhes, e
 * mostra um resumo para a pessoa confirmar antes de gravar (US-05).
 *
 * Numa perda, o local passa aos códigos do catálogo e a hora a um intervalo, como no
 * formulário (US-31), com regras fixas (`where.ts`, `when.ts`). Uma hora que não se
 * percebe volta a ser perguntada.
 *
 * O modelo só ajuda: tira vários campos de uma frase e personaliza a pergunta
 * dos detalhes. Se falhar, a mensagem conta como resposta à última pergunta e
 * as perguntas são as fixas, por isso a conversa chega sempre ao fim.
 */
@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(private readonly ollama: OllamaService) {}

  async reply(draft: Draft, message: string, now = new Date()): Promise<Turn> {
    if (draft.asking === 'confirm') {
      return this.confirm(draft, message, now);
    }
    const next: Draft = { ...draft, kind: draft.kind ?? detectKind(message) };
    let usedAi = false;
    let understoodOtherField = false;

    // Os detalhes servem para verificar a posse e nunca vão para o modelo (US-15).
    if (draft.asking !== 'details') {
      const extraction = await this.extract(message, draft);
      if (extraction) {
        usedAi = true;
        if (extraction.kind !== 'unknown') {
          next.kind ??= extraction.kind;
        }
        const values = groundedFields(
          {
            description: extraction.item,
            location: extraction.location,
            timeDescription: extraction.time,
          },
          message,
          draft.asking,
        );
        next.description ??= values.description;
        next.location ??= values.location;
        next.timeDescription ??= values.timeDescription;
        understoodOtherField = Object.keys(values).length > 0;
      }
    }

    // Se o modelo não percebeu nada (ou está em baixo), a mensagem é a resposta à
    // pergunta feita. Se percebeu outro campo, a pessoa não respondeu: volta a perguntar.
    const asking = draft.asking;
    if (asking && asking !== 'kind' && !next[asking] && !understoodOtherField) {
      next[asking] = message.trim().slice(0, MAX_FIELD_LENGTH);
    }

    // Numa perda, a hora tem de dar um intervalo; senão, volta a ser perguntada.
    const timeUnclear =
      next.kind === 'lost' &&
      next.timeDescription !== undefined &&
      !parseWhen(next.timeDescription, now);
    if (timeUnclear) {
      delete next.timeDescription;
    }

    const missing = FIELDS.find((field) => !next[field]);
    if (!missing) {
      return this.askToConfirm(next, usedAi, now);
    }

    if (missing === 'timeDescription' && timeUnclear) {
      return {
        reply: TIME_AGAIN,
        draft: { ...next, asking: missing },
        complete: false,
        usedAi,
      };
    }
    const ask = await this.ask(missing, next);
    const repeated = missing === asking ? 'Não percebi bem. ' : '';
    return {
      reply: `${repeated}${ask.text}`,
      draft: { ...next, asking: missing },
      complete: false,
      usedAi: usedAi || ask.usedAi,
    };
  }

  /** O resumo para confirmar: numa perda, com o local e a hora como vão ser gravados. */
  private askToConfirm(draft: Draft, usedAi: boolean, now: Date): Turn {
    return {
      reply: confirmation(draft, this.lostReport(draft, now)),
      draft: { ...draft, asking: 'confirm' },
      complete: false,
      usedAi,
    };
  }

  private lostReport(draft: Draft, now: Date) {
    if (draft.kind !== 'lost' || !draft.location || !draft.timeDescription) {
      return undefined;
    }
    const when = parseWhen(draft.timeDescription, now);
    return when && { place: parseWhere(draft.location), when };
  }

  /**
   * A resposta ao resumo: «sim» grava; outra coisa é uma correção do objeto, do local
   * ou da hora, e o resumo volta a aparecer. Os detalhes não se corrigem aqui, para
   * nunca irem para o modelo (US-15).
   */
  private async confirm(
    draft: Draft,
    message: string,
    now: Date,
  ): Promise<Turn> {
    const confirmed: Draft = { ...draft };
    delete confirmed.asking;

    if (YES.test(normalize(message))) {
      const lost = this.lostReport(confirmed, now);
      return {
        reply: done(confirmed),
        draft: confirmed,
        complete: true,
        usedAi: false,
        ...(lost && {
          report: {
            locations: lost.place.locations,
            approximateLocation: lost.place.approximate,
            lostFrom: lost.when.from,
            lostTo: lost.when.to,
          },
        }),
      };
    }

    const corrected: Draft = { ...confirmed };
    let usedAi = false;
    const extraction = await this.extract(message, draft);
    if (extraction) {
      usedAi = true;
      const values = groundedFields(
        {
          description: extraction.item,
          location: extraction.location,
          timeDescription: extraction.time,
        },
        message,
        undefined,
      );
      Object.assign(corrected, values);
    }
    // Sem modelo, ainda se reconhecem uma sala ou um edifício e uma hora.
    if (corrected.location === confirmed.location) {
      const place = parseWhere(message);
      if (place.locations[0] !== message.trim().slice(0, 200)) {
        corrected.location = message.trim().slice(0, MAX_FIELD_LENGTH);
      }
    }
    if (
      corrected.timeDescription === confirmed.timeDescription &&
      parseWhen(message, now)
    ) {
      corrected.timeDescription = message.trim().slice(0, MAX_FIELD_LENGTH);
    }
    if (
      corrected.kind === 'lost' &&
      corrected.timeDescription &&
      !parseWhen(corrected.timeDescription, now)
    ) {
      corrected.timeDescription = confirmed.timeDescription;
    }

    const changed = (
      ['description', 'location', 'timeDescription'] as const
    ).some((field) => corrected[field] !== confirmed[field]);
    if (!changed) {
      return { reply: CORRECTION_HELP, draft, complete: false, usedAi };
    }
    return this.askToConfirm(corrected, usedAi, now);
  }

  private async extract(
    message: string,
    draft: Draft,
  ): Promise<Extraction | undefined> {
    const lastQuestion =
      draft.asking === 'confirm'
        ? 'Is this summary right? Say what to change.'
        : draft.asking && question(draft.asking, draft);
    try {
      return await this.ollama.generateJson<Extraction>(
        EXTRACTION_PROMPT,
        extractionInput(message, lastQuestion),
        EXTRACTION_SCHEMA,
        EXTRACTION_EXAMPLES,
      );
    } catch (error) {
      this.logger.warn(`Extração sem modelo: ${String(error)}`);
      return undefined;
    }
  }

  private async ask(
    field: Field,
    draft: Draft,
  ): Promise<{ text: string; usedAi: boolean }> {
    if (field === 'details' && draft.kind && draft.description) {
      try {
        const { question: text } = await this.ollama.generateJson<{
          question: string;
        }>(
          detailsPrompt(draft.kind),
          detailsInput(draft.description),
          DETAILS_SCHEMA,
          DETAILS_EXAMPLES[draft.kind],
        );
        const trimmed = text.trim();
        if (
          trimmed.endsWith('?') &&
          trimmed.length <= 300 &&
          isSafeQuestion(trimmed)
        ) {
          return {
            text: `${trimmed} ${privacyNote(draft.kind)}`,
            usedAi: true,
          };
        }
      } catch (error) {
        this.logger.warn(`Pergunta dos detalhes sem modelo: ${String(error)}`);
      }
    }
    return { text: question(field, draft), usedAi: false };
  }
}
