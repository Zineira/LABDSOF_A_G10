import type { Field } from './draft.js';

// Tira o objeto, o local e a hora de uma frase, só com regras (#223). Serve quando o modelo
// falha, para não voltar a perguntar o que a pessoa já disse, e para completar o que ele
// encurta («garrafa azul», sem a marca). O que as regras não apanham é perguntado.

export type Said = {
  description?: string;
  location?: string;
  timeDescription?: string;
};

/** Sem acentos nem maiúsculas, com o mesmo comprimento: os índices servem no original. */
function fold(text: string): string {
  return [...text]
    .map((char) => {
      const plain = char
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase();
      return plain.length === char.length ? plain : char;
    })
    .join('');
}

const WEEKDAY =
  '(?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)?';
const PART = '(?:manha|tarde|noite|madrugada|hora d[eo] almoco|almoco)';
const CLOCK = String.raw`\d{1,2}(?:\s?h(?:\s?\d{2})?|:\d{2})(?!\d)`;
const DAY = [
  'anteontem',
  'ontem',
  'hoje',
  `entre ${WEEKDAY} e ${WEEKDAY}`,
  // «segunda» sozinha também é um número: só com «na» ou «-feira».
  `n[ao] (?:ultim[ao] |passad[ao] )?${WEEKDAY}(?: passad[ao])?`,
  '(?:segunda|terca|quarta|quinta|sexta)-feira',
  String.raw`(?:no )?dia \d{1,2}(?!\d)`,
  String.raw`(?:n[oa] |a )?\d{1,2}/\d{1,2}(?:/\d{2,4})?(?!\d)`,
  '(?:algures )?(?:n?a )?semana passada',
  'ha (?:pouco|bocado)',
  'agora mesmo',
  `est[ae] ${PART}`,
].join('|');
const HOUR = `(?:(?:por volta|perto|cerca) d[ao]s? |[aà]s |pelas )?${CLOCK}`;
const BETWEEN = `entre (?:as )?${CLOCK} e (?:as )?${CLOCK}`;
const MOMENT = `${BETWEEN}|(?:de|d|a|da|na|pela|ao|durante a|durante o) ${PART}|${HOUR}`;
const UNSURE = ',? (?:mas )?nao sei (?:bem )?(?:a que horas|quando)';
const TIME = new RegExp(
  String.raw`(?<![\p{L}\d])(?:(?:${DAY})(?:,? (?:${MOMENT}))*(?:${UNSURE})?|${BETWEEN}|(?:por volta|perto|cerca) d[ao]s? ${CLOCK}|as ${CLOCK})(?![\p{L}])`,
  'u',
);

const CODE = String.raw`(?:sala )?[a-z][ -]?\d{3}(?!\d)`;
const BUILDING = '(?:bloco|edificio) [a-z]';
const NAMED =
  '(?:biblioteca|cantina|refeitorio|cafetaria|bar|auditorio|ginasio|reprografia|secretaria|portaria|estacionamento|parque(?: de estacionamento)?|sala de estudo|casa de banho|associacao de estudantes)';
const PLACE = `(?:${CODE}|${BUILDING}|${NAMED}(?: d[oa] (?:${BUILDING}|[a-z]))?)`;
// Com «na», «no» ou «em»: «o cartão da biblioteca» é o objeto, não o local.
const LOCATION = new RegExp(
  String.raw`(?<![\p{L}\d])(?<before>(?:algures )?(?:n[oa]|em|junto a?o?|perto d[oa]|ao pe d[oa]) )(?<place>${PLACE}(?:(?:,| ou| e) (?:n[oa] )?${PLACE})*)(?![\p{L}\d])`,
  'u',
);
const BARE_CODE = new RegExp(
  String.raw`(?<![\p{L}\d])(?<place>[a-z]-?\d{3}|sala [a-z][ -]?\d{3})(?![\p{L}\d])`,
  'u',
);

const LOST_OR_FOUND =
  /(?<!\p{L})(?:perdi|encontrei|esqueci(?:-me)?(?: d[oae]s?)?)\s+/u;
const ARTICLE =
  /^(?:(?:o|a|os|as|um|uma|uns|umas)\s+)?(?:(?:meu|minha|meus|minhas)\s+)?/;
/** Onde acaba o objeto, quando a frase continua. */
const ITEM_END =
  /[.,;!?\n]|\s(?:que|quando|mas|porque|n[oa]s?|em|algures|e nao)\s/;
/** «Uma coisa» e «nada» não dizem que objeto é. */
const VAGUE =
  /^(?:(?:uma?|algum|alguma)\s+)?(?:coisas?|objetos?|algo|cenas?|isto|isso|nada|tudo)(?!\p{L})/u;
/** O que pode sobrar numa resposta sem querer dizer mais nada. */
const FILLER =
  /(?<!\p{L})(?:foi|perdi-?[oa]?|deixei-?[oa]?|acho que|penso que|talvez|nao sei bem|algures|n[oa]|em|e|ou|sim)(?!\p{L})|[\s.,;!?]/gu;

type Span = { start: number; end: number };

function find(pattern: RegExp, folded: string): Span | undefined {
  const match = pattern.exec(folded);
  if (!match) return undefined;
  const start = match.index + (match.groups?.before?.length ?? 0);
  const end = match.index + match[0].length;
  return { start, end };
}

const clean = (text: string) =>
  text.replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, '').replace(/\s+/g, ' ');

/**
 * Lê a mensagem. Com `asking`, a mensagem é também a resposta a essa pergunta: o que sobra
 * depois de tirar a hora e o local é o objeto ou o local que se perguntou.
 */
export function extractByRules(message: string, asking?: Field): Said {
  const text = message.normalize('NFC');
  const folded = fold(text);
  const time = find(TIME, folded);
  const place = find(LOCATION, folded) ?? find(BARE_CODE, folded);
  const slice = (span: Span) => clean(text.slice(span.start, span.end));

  const said: Said = {};
  if (time) said.timeDescription = slice(time);
  if (place) said.location = slice(place);

  // O objeto acaba onde começa a hora ou o local.
  const cutAt = (from: number) =>
    Math.min(
      ...[time, place]
        .filter((span) => span !== undefined && span.start >= from)
        .map((span) => (span as Span).start),
      text.length,
    );
  const verb = LOST_OR_FOUND.exec(folded);
  if (verb) {
    const from = verb.index + verb[0].length;
    const rest = folded.slice(from, cutAt(from));
    const article = ARTICLE.exec(rest)?.[0].length ?? 0;
    const end = ITEM_END.exec(`${rest} `)?.index ?? rest.length;
    const item = clean(text.slice(from + article, from + end));
    if (item && !VAGUE.test(rest) && !VAGUE.test(fold(item))) {
      said.description = item;
    }
  } else if (asking === 'description' && (time || place)) {
    const rest = folded.slice(0, cutAt(0));
    const end = ITEM_END.exec(`${rest} `)?.index ?? rest.length;
    const item = clean(text.slice(0, end));
    // Em «na B201», antes do local só fica «na»: não é um objeto.
    const empty = fold(item).replace(FILLER, '') === '';
    if (!empty && !VAGUE.test(fold(item))) said.description = item;
  }
  if (asking === 'location' && !place && time) {
    const rest = `${text.slice(0, time.start)} ${text.slice(time.end)}`;
    if (fold(rest).replace(FILLER, '').length >= 3) said.location = clean(rest);
  }
  return said;
}

/**
 * A mensagem é só um local do catálogo, uma hora ou os dois («na B204, ontem à tarde»):
 * as regras chegam e não é preciso esperar pelo modelo.
 */
export function saysOnlyWhereAndWhen(message: string): boolean {
  let folded = fold(message.normalize('NFC'));
  let found = false;
  for (const pattern of [TIME, LOCATION, BARE_CODE]) {
    const span = find(pattern, folded);
    if (!span) continue;
    found = true;
    folded = `${folded.slice(0, span.start)} ${folded.slice(span.end)}`;
  }
  return found && folded.replace(FILLER, '') === '';
}

const CONTAINER =
  'carteira|porta-moedas|mochila|mala|malinha|bolsa|saco|sacola|estojo|pasta|necessaire';
const CONTENTS = new RegExp(
  String.raw`^(?<object>(?:\p{L}+ ){0,3}?(?:${CONTAINER})(?!\p{L}).*?),? (?<contents>(?:com|que tinha|que levava) .+)$`,
  'u',
);

/**
 * Separa o que uma carteira ou mochila tinha dentro («carteira com 50 euros»). É um detalhe
 * privado: serve para verificar a posse, e a descrição vai nos eventos e para o modelo.
 */
export function splitContents(description: string): {
  description: string;
  details?: string;
} {
  const text = description.normalize('NFC');
  const match = CONTENTS.exec(fold(text));
  const object = match?.groups?.object;
  if (!object) return { description };
  return {
    description: clean(text.slice(0, object.length)),
    details: clean(text.slice(object.length)),
  };
}

const COLOUR =
  /(?<!\p{L})(?:pret|branc|vermelh|amarel|cinzent|castanh|rox|dourad|pratead)[oa]s?(?!\p{L})|(?<!\p{L})(?:azul|azuis|verdes?|rosa|laranja|beges?|cinzas?)(?!\p{L})/u;
/** «da Decathlon»: uma marca é um nome próprio. */
const BRAND = /(?<!\p{L})d[ao]\s+\p{Lu}/u;

/** O que a descrição já diz, para não o perguntar outra vez nos detalhes. */
export function alreadySaid(description = ''): {
  colour: boolean;
  brand: boolean;
} {
  return {
    colour: COLOUR.test(fold(description)),
    brand: BRAND.test(description),
  };
}

/** A pergunta do modelo pede uma coisa que a descrição já diz. */
export function asksAgain(question: string, description = ''): boolean {
  const said = alreadySaid(description);
  const folded = fold(question);
  return (
    (said.colour && /(?<!\p{L})cor(?:es)?(?!\p{L})/u.test(folded)) ||
    (said.brand && /(?<!\p{L})marca(?!\p{L})/u.test(folded))
  );
}
