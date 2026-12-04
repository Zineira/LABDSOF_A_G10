// A hora da perda dita em texto ("ontem à tarde", "30/11 às 14h") passa a um intervalo
// (US-05), o mesmo que o formulário pede (US-31). Só regras fixas, sem modelo: o que não
// se percebe volta a ser perguntado.

export type Interval = { from: string; to: string };

const ZONE = 'Europe/Lisbon';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** Diferença entre Lisboa e UTC, em minutos, num instante (0 no inverno, 60 no verão). */
function lisbonOffsetMinutes(at: Date): number {
  const name = new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONE,
    timeZoneName: 'shortOffset',
  })
    .formatToParts(at)
    .find((part) => part.type === 'timeZoneName')?.value;
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name ?? '');
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
}

type Day = { year: number; month: number; date: number };

/** O dia de um instante, em Lisboa. */
function lisbonDay(at: Date): Day {
  const [year, month, date] = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE,
  })
    .format(at)
    .split('-')
    .map(Number);
  return { year, month, date };
}

function addDays(day: Day, days: number): Day {
  const moved = new Date(
    Date.UTC(day.year, day.month - 1, day.date) + days * DAY,
  );
  return {
    year: moved.getUTCFullYear(),
    month: moved.getUTCMonth() + 1,
    date: moved.getUTCDate(),
  };
}

function weekday(day: Day): number {
  return new Date(Date.UTC(day.year, day.month - 1, day.date)).getUTCDay();
}

function after(a: Day, b: Day): boolean {
  return (
    Date.UTC(a.year, a.month - 1, a.date) >
    Date.UTC(b.year, b.month - 1, b.date)
  );
}

/** O instante de um dia e de uma hora de Lisboa. */
function instant(day: Day, minutes: number): Date {
  const asUtc = Date.UTC(day.year, day.month - 1, day.date) + minutes * 60_000;
  return new Date(asUtc - lisbonOffsetMinutes(new Date(asUtc)) * 60_000);
}

const WEEKDAYS = [
  'domingo',
  'segunda',
  'terca',
  'quarta',
  'quinta',
  'sexta',
  'sabado',
];

/** O dia de que a pessoa fala, ou `undefined` se não disser nenhum. */
function dayFrom(text: string, today: Day): Day | undefined {
  if (/\banteontem\b/.test(text)) return addDays(today, -2);
  if (/\bontem\b/.test(text)) return addDays(today, -1);
  if (/\bhoje\b/.test(text)) return today;

  const date = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?\b/.exec(text);
  if (date) {
    const day = {
      year: today.year,
      month: Number(date[2]),
      date: Number(date[1]),
    };
    if (date[3])
      day.year = Number(date[3].length === 2 ? `20${date[3]}` : date[3]);
    else if (after(day, today)) day.year -= 1;
    const valid = new Date(Date.UTC(day.year, day.month - 1, day.date));
    if (
      valid.getUTCMonth() + 1 !== day.month ||
      valid.getUTCDate() !== day.date
    ) {
      return undefined;
    }
    return day;
  }

  const ofMonth = /\bdia (\d{1,2})\b/.exec(text);
  if (ofMonth) {
    let day = { ...today, date: Number(ofMonth[1]) };
    if (after(day, today)) {
      const previous = addDays({ ...today, date: 1 }, -1);
      day = { ...previous, date: day.date };
    }
    return day;
  }

  const named = WEEKDAYS.findIndex((name) =>
    new RegExp(`\\b${name}\\b`).test(text),
  );
  if (named >= 0) {
    // O último dia com esse nome, hoje incluído.
    return addDays(today, -((weekday(today) - named + 7) % 7));
  }
  return undefined;
}

const PARTS: [RegExp, number, number][] = [
  [/\bmadrugada\b/, 0, 8 * 60 - 1],
  [/\bmanha\b/, 8 * 60, 12 * 60 - 1],
  [/\balmoco\b/, 12 * 60, 14 * 60 - 1],
  [/\btarde\b/, 12 * 60, 19 * 60 - 1],
  [/\bnoite\b/, 19 * 60, 24 * 60 - 1],
];

const TIME = String.raw`(\d{1,2})(?:\s?h\s?(\d{2})?|:(\d{2}))`;

function minutesOf(hours: string, ...minutes: (string | undefined)[]) {
  const h = Number(hours);
  const m = Number(minutes.find((value) => value !== undefined) ?? 0);
  return h <= 23 && m <= 59 ? h * 60 + m : undefined;
}

/** As horas de que a pessoa fala, em minutos desde a meia-noite. */
function hoursFrom(text: string): [number, number] | undefined {
  const range = new RegExp(
    `\\bentre (?:as )?${TIME}\\s*e (?:as )?${TIME}`,
  ).exec(text);
  if (range) {
    const start = minutesOf(range[1], range[2], range[3]);
    const end = minutesOf(range[4], range[5], range[6]);
    if (start !== undefined && end !== undefined && start <= end)
      return [start, end];
  }
  const single = new RegExp(`\\b${TIME}(?![\\d/])`).exec(text);
  if (single) {
    const at = minutesOf(single[1], single[2], single[3]);
    // Uma hora dita é aproximada: uma hora antes e uma hora depois.
    if (at !== undefined)
      return [Math.max(0, at - 60), Math.min(24 * 60 - 1, at + 60)];
  }
  const part = PARTS.find(([pattern]) => pattern.test(text));
  return part ? [part[1], part[2]] : undefined;
}

/**
 * O intervalo em que a pessoa diz ter perdido o objeto, ou `undefined` se não se
 * perceber ou for no futuro. Nunca acaba depois de agora.
 */
export function parseWhen(
  said: string,
  now = new Date(),
): Interval | undefined {
  const text = normalize(said);
  const cap = (from: Date, to: Date): Interval | undefined => {
    if (from.getTime() > now.getTime()) return undefined;
    const end = to.getTime() > now.getTime() ? now : to;
    return { from: from.toISOString(), to: end.toISOString() };
  };

  if (/\b(ha (pouco|bocado)|agora mesmo)\b/.test(text)) {
    return cap(new Date(now.getTime() - 2 * HOUR), now);
  }
  const today = lisbonDay(now);
  if (/\bsemana passada\b/.test(text)) {
    return cap(instant(addDays(today, -13), 0), now);
  }

  const day = dayFrom(text, today);
  const hours = hoursFrom(text);
  if (!day && !hours) {
    // "Não sei": os últimos 7 dias.
    if (/\bnao (sei|me lembro|tenho a certeza)\b/.test(text)) {
      return cap(instant(addDays(today, -6), 0), now);
    }
    return undefined;
  }
  const [start, end] = hours ?? [0, 24 * 60 - 1];
  const on = day ?? today;
  return cap(instant(on, start), instant(on, end));
}

/** "03/12/2026, entre as 13:00 e as 17:00", em Lisboa, para o resumo. */
export function formatInterval({ from, to }: Interval): string {
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString('pt-PT', { timeZone: ZONE });
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString('pt-PT', {
      timeZone: ZONE,
      hour: '2-digit',
      minute: '2-digit',
    });
  return date(from) === date(to)
    ? `${date(from)}, entre as ${time(from)} e as ${time(to)}`
    : `entre ${date(from)} às ${time(from)} e ${date(to)} às ${time(to)}`;
}
