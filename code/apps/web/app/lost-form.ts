// O que o formulário da perda envia à api (US-31). Usado no browser, para o resumo
// antes de gravar, e no servidor, antes de chamar a api.

export type LostForm = {
  description: string;
  details?: string;
  /** Códigos de espaço (B201), só o edifício (B) ou texto livre. */
  locations: string[];
  approximateLocation: boolean;
  lostFrom: string;
  lostTo: string;
};

export type LostFormResult =
  { ok: true; value: LostForm } | { ok: false; error: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

/** Diferença entre Lisboa e UTC, em minutos, num instante (0 no inverno, 60 no verão). */
function lisbonOffsetMinutes(at: Date): number {
  const name = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon",
    timeZoneName: "shortOffset",
  })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")?.value;
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(name ?? "");
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === "-" ? -minutes : minutes;
}

/** O instante de uma data e hora de Lisboa ("2026-12-03", "14:30"). */
export function lisbonInstant(day: string, time: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const asUtc = Date.UTC(year, month - 1, date, hours, minutes);
  return new Date(asUtc - lisbonOffsetMinutes(new Date(asUtc)) * 60_000);
}

/** O dia de hoje em Lisboa ("2026-12-04"). */
export function lisbonToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(
    now,
  );
}

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

type RegisteredOther = { locations: string[]; approximateLocation: boolean };

function registeredOther(formData: FormData): RegisteredOther | null {
  const value = text(formData, "registeredOther");
  try {
    return value ? (JSON.parse(value) as RegisteredOther) : null;
  } catch {
    return null;
  }
}

/**
 * O local escolhido (US-30). Uma sala dá um local exato; só o edifício, várias salas
 * ou um local escrito à mão dão um local aproximado.
 */
function locationFrom(formData: FormData) {
  const rooms = formData
    .getAll("rooms")
    .map((room) => String(room).trim())
    .filter(Boolean);
  const building = text(formData, "building");
  const other = text(formData, "otherLocation");

  const locations = rooms.length > 0 ? rooms : building ? [building] : [];
  // Ao editar (US-07), "Outro local" pode juntar vários códigos. Se a pessoa não lhe
  // mexeu, ficam os códigos registados, e não o texto junto.
  const registered = registeredOther(formData);
  if (registered && other === registered.locations.join(", ")) {
    if (locations.length === 0) return registered;
    locations.push(...registered.locations);
  } else if (other) {
    locations.push(other);
  }
  const exact = rooms.length === 1 && !other;
  return { locations, approximateLocation: locations.length > 0 && !exact };
}

/**
 * A hora (aproximada) da perda: um dia e, se a pessoa souber, entre que horas.
 * Sem horas, é o dia todo. Nunca acaba depois de agora.
 */
function intervalFrom(
  formData: FormData,
  now: Date,
): { error: string } | { lostFrom: string; lostTo: string } {
  // Ao editar uma perda de vários dias, o período registado mantém-se se a pessoa
  // não o desmarcar (o formulário só escolhe um dia).
  const [keptFrom, keptTo] = text(formData, "keepInterval").split("|");
  if (keptFrom && keptTo) return { lostFrom: keptFrom, lostTo: keptTo };

  const day = text(formData, "lostDate");
  const fromTime = text(formData, "fromTime");
  const toTime = text(formData, "toTime");
  if (!DAY.test(day)) return { error: "Diz em que dia o perdeste." };
  if ((fromTime && !TIME.test(fromTime)) || (toTime && !TIME.test(toTime)))
    return { error: "As horas têm de ser no formato 14:30." };

  const from = lisbonInstant(day, fromTime || "00:00");
  let to = lisbonInstant(day, toTime || "23:59");
  if (from.getTime() > now.getTime())
    return { error: "A hora em que o perdeste não pode ser no futuro." };
  if (from.getTime() > to.getTime())
    return { error: "A primeira hora tem de ser antes da segunda." };
  if (to.getTime() > now.getTime()) to = now;
  return { lostFrom: from.toISOString(), lostTo: to.toISOString() };
}

/** Os campos do formulário preenchidos com uma perda já registada (US-07). */
export type LostFormValues = {
  description: string;
  details: string;
  building: string;
  rooms: string[];
  otherLocation: string;
  /** Os códigos juntos em "Outro local", em JSON, para não se perderem ao gravar. */
  registeredOther?: string;
  lostDate: string;
  fromTime: string;
  toTime: string;
  /** Só numa perda de vários dias: "inicio|fim". */
  keepInterval?: string;
};

function lisbonTime(at: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon",
    hour: "2-digit",
    minute: "2-digit",
  }).format(at);
}

export function toFormValues(
  report: {
    description: string;
    details: string | null;
    locations: string[];
    approximateLocation: boolean;
    lostBetween: { from: string; to: string } | null;
    location: string | null;
  },
  spaces: { code: string; building: string }[] | null,
  today: string,
): LostFormValues {
  const locations =
    report.locations.length > 0
      ? report.locations
      : report.location
        ? [report.location]
        : [];
  const room = spaces?.find((space) => locations.includes(space.code));
  const building =
    room?.building ??
    spaces?.find((space) => locations.includes(space.building))?.building ??
    "";
  const rooms = locations.filter((code) =>
    spaces?.some((s) => s.code === code && s.building === building),
  );
  const other = locations.filter(
    (code) => !rooms.includes(code) && code !== building,
  );

  const from = report.lostBetween && new Date(report.lostBetween.from);
  const to = report.lostBetween && new Date(report.lostBetween.to);
  const lostDate = from ? lisbonToday(from) : today;
  const fromTime = from ? lisbonTime(from) : "";
  const toTime = to ? lisbonTime(to) : "";
  const severalDays = from && to && lisbonToday(to) !== lostDate;

  return {
    description: report.description,
    details: report.details ?? "",
    building,
    rooms,
    otherLocation: other.join(", "),
    ...(other.length > 0 && {
      registeredOther: JSON.stringify({
        locations: other,
        approximateLocation: report.approximateLocation,
      } satisfies RegisteredOther),
    }),
    lostDate,
    fromTime: fromTime === "00:00" ? "" : fromTime,
    toTime: toTime === "23:59" || severalDays ? "" : toTime,
    ...(severalDays && {
      keepInterval: `${from.toISOString()}|${to.toISOString()}`,
    }),
  };
}

export function readLostForm(
  formData: FormData,
  now = new Date(),
): LostFormResult {
  const description = text(formData, "description");
  if (!description)
    return { ok: false, error: "Descreve o objeto que perdeste." };

  const { locations, approximateLocation } = locationFrom(formData);
  if (locations.length === 0)
    return {
      ok: false,
      error: "Diz onde o perdeste: pelo menos o edifício, ou escreve o local.",
    };

  const interval = intervalFrom(formData, now);
  if ("error" in interval) return { ok: false, error: interval.error };

  const details = text(formData, "details");
  return {
    ok: true,
    value: {
      description,
      ...(details && { details }),
      locations,
      approximateLocation,
      lostFrom: interval.lostFrom,
      lostTo: interval.lostTo,
    },
  };
}
