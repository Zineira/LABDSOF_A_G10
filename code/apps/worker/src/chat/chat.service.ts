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
import { privacyNote, question, summary } from './texts.js';

/**
 * Conduz a conversa até ter o tipo, o objeto, o local, a hora e os detalhes.
 *
 * O modelo só ajuda: tira vários campos de uma frase e personaliza a pergunta
 * dos detalhes. Se falhar, a mensagem conta como resposta à última pergunta e
 * as perguntas são as fixas, por isso a conversa chega sempre ao fim.
 */
@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(private readonly ollama: OllamaService) {}

  async reply(draft: Draft, message: string): Promise<Turn> {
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

    const missing = FIELDS.find((field) => !next[field]);
    if (!missing) {
      delete next.asking;
      return { reply: summary(next), draft: next, complete: true, usedAi };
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

  private async extract(
    message: string,
    draft: Draft,
  ): Promise<Extraction | undefined> {
    const lastQuestion = draft.asking && question(draft.asking, draft);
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
