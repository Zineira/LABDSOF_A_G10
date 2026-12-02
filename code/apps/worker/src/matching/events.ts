// Contratos dos eventos que o módulo de correspondência consome.
// Provisórios até ao EN-07: quando os contratos forem publicados, alinham-se aqui.
// Só levam campos públicos: nunca a identidade do dono nem os detalhes privados (US-15, NFR-02).

/** Intervalo em que a pessoa diz ter perdido ou encontrado o objeto (ISO 8601). */
export type DateRange = { from: string; to: string };

export type LostItemReported = {
  type: 'LostItemReported';
  eventId: string;
  lostReportId: string;
  category?: string;
  description: string;
  /** Códigos de espaço (por exemplo "B201") ou texto livre. */
  locations: string[];
  /** Só o edifício ou vários espaços (US-30). */
  approximateLocation: boolean;
  lostBetween: DateRange;
};

export type FoundItemRegistered = {
  type: 'FoundItemRegistered';
  eventId: string;
  foundItemId: string;
  category?: string;
  description: string;
  foundLocation?: string;
  foundAt: string;
};

export type MatchingEvent = LostItemReported | FoundItemRegistered;
