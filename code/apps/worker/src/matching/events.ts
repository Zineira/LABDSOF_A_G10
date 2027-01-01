// Contratos dos eventos que o módulo de correspondência consome e publica, alinhados
// com os esquemas do EN-07 (`code/contracts/events/*.v1.schema.json`).
// Só levam campos públicos: nunca a identidade do dono nem os detalhes privados (US-15, NFR-02).

/** Intervalo em que a pessoa diz ter perdido ou encontrado o objeto (ISO 8601). */
export type DateRange = { from: string; to: string };

/** Campos do envelope (ADR-005) que a correspondência usa. */
type Envelope = {
  eventId: string;
  occurredAt?: string;
  correlationId?: string;
};

export type LostItemReported = Envelope & {
  type: 'LostItemReported';
  lostReportId: string;
  category?: string;
  description: string;
  /** O que a pessoa acrescentou na pergunta dos detalhes; entra na comparação. */
  additionalDescription?: string;
  /** Códigos de espaço (por exemplo "B201") ou texto livre. */
  locations: string[];
  /** Só o edifício ou vários espaços (US-30). */
  approximateLocation: boolean;
  lostBetween: DateRange;
};

export type FoundItemRegistered = Envelope & {
  type: 'FoundItemRegistered';
  foundItemId: string;
  category?: string;
  description: string;
  foundLocation?: string;
  foundAt: string;
};

/** O dono apagou os seus dados (US-04): a cópia da perda sai da projeção. */
export type LostItemErased = Envelope & {
  type: 'LostItemErased';
  lostReportId: string;
};

export type MatchingEvent = LostItemReported | FoundItemRegistered;

/** Publicado pelo worker para cada par acima do limiar (US-12.2). Consumido pela api, que o põe na fila do vigilante. */
export type MatchSuggested = Envelope & {
  type: 'MatchSuggested';
  occurredAt: string;
  lostReportId: string;
  foundItemId: string;
  score: {
    value: number;
    origin: 'AI' | 'RULES';
    version: string;
    explanation: string;
  };
};
