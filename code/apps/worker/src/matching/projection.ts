import { Injectable } from '@nestjs/common';
import { DateRange, MatchingEvent } from './events.js';

/** Cópia só com os campos públicos de uma perda ou de um objeto encontrado. */
export type ProjectionEntry = {
  side: 'lost' | 'found';
  id: string;
  category?: string;
  description: string;
  locations: string[];
  approximateLocation: boolean;
  dates: DateRange;
};

/** Par (perda, encontrado) que vale a pena pontuar (US-12.2, US-13). */
export type Candidate = { lostReportId: string; foundItemId: string };

/**
 * Onde o módulo guarda a projeção, os eventos já tratados e os candidatos.
 * Na base de dados, no schema `matching` (EN-14, ADR-004); em memória, nos testes.
 */
export interface ProjectionStore {
  hasProcessed(eventId: string): Promise<boolean>;
  markProcessed(eventId: string): Promise<void>;
  upsert(entry: ProjectionEntry): Promise<void>;
  find(
    side: ProjectionEntry['side'],
    id: string,
  ): Promise<ProjectionEntry | null>;
  /** Apaga os candidatos de uma perda, para voltarem a ser pontuados. */
  forgetCandidates(lostReportId: string): Promise<void>;
  /** Apaga a cópia de uma perda e os seus pares, e não a volta a aceitar (US-04). */
  eraseReport(lostReportId: string): Promise<void>;
  wasErased(lostReportId: string): Promise<boolean>;
  listSide(side: ProjectionEntry['side']): Promise<ProjectionEntry[]>;
  /** Os candidatos que ainda não existem, sem os gravar. */
  filterNew(candidates: Candidate[]): Promise<Candidate[]>;
  /** Grava os candidatos; devolve só os que ainda não existiam. */
  addCandidates(candidates: Candidate[]): Promise<Candidate[]>;
}

export const PROJECTION_STORE = Symbol('PROJECTION_STORE');

/** Se duas cópias têm o mesmo conteúdo para a correspondência. */
export function sameEntry(a: ProjectionEntry, b: ProjectionEntry): boolean {
  const key = (e: ProjectionEntry) =>
    JSON.stringify([
      e.category ?? null,
      e.description,
      e.locations,
      e.approximateLocation,
      Date.parse(e.dates.from),
      Date.parse(e.dates.to),
    ]);
  return key(a) === key(b);
}

export function toEntry(event: MatchingEvent): ProjectionEntry {
  if (event.type === 'LostItemReported') {
    return {
      side: 'lost',
      id: event.lostReportId,
      category: event.category,
      description: [event.description, event.additionalDescription]
        .filter(Boolean)
        .join(' '),
      locations: event.locations,
      approximateLocation: event.approximateLocation,
      dates: event.lostBetween,
    };
  }
  return {
    side: 'found',
    id: event.foundItemId,
    category: event.category,
    description: event.description,
    locations: event.foundLocation ? [event.foundLocation] : [],
    approximateLocation: false,
    dates: { from: event.foundAt, to: event.foundAt },
  };
}

@Injectable()
export class InMemoryProjectionStore implements ProjectionStore {
  private readonly processed = new Set<string>();
  private readonly entries = new Map<string, ProjectionEntry>();
  private readonly candidates = new Set<string>();
  private readonly erased = new Set<string>();

  async hasProcessed(eventId: string): Promise<boolean> {
    return this.processed.has(eventId);
  }

  async markProcessed(eventId: string): Promise<void> {
    this.processed.add(eventId);
  }

  async upsert(entry: ProjectionEntry): Promise<void> {
    this.entries.set(`${entry.side}:${entry.id}`, entry);
  }

  async find(
    side: ProjectionEntry['side'],
    id: string,
  ): Promise<ProjectionEntry | null> {
    return this.entries.get(`${side}:${id}`) ?? null;
  }

  async forgetCandidates(lostReportId: string): Promise<void> {
    for (const key of this.candidates) {
      if (key.startsWith(`${lostReportId}:`)) this.candidates.delete(key);
    }
  }

  async eraseReport(lostReportId: string): Promise<void> {
    this.erased.add(lostReportId);
    this.entries.delete(`lost:${lostReportId}`);
    await this.forgetCandidates(lostReportId);
  }

  async wasErased(lostReportId: string): Promise<boolean> {
    return this.erased.has(lostReportId);
  }

  async listSide(side: ProjectionEntry['side']): Promise<ProjectionEntry[]> {
    return [...this.entries.values()].filter((entry) => entry.side === side);
  }

  async filterNew(candidates: Candidate[]): Promise<Candidate[]> {
    return candidates.filter(
      ({ lostReportId, foundItemId }) =>
        !this.candidates.has(`${lostReportId}:${foundItemId}`),
    );
  }

  async addCandidates(candidates: Candidate[]): Promise<Candidate[]> {
    return candidates.filter(({ lostReportId, foundItemId }) => {
      const key = `${lostReportId}:${foundItemId}`;
      if (this.candidates.has(key)) {
        return false;
      }
      this.candidates.add(key);
      return true;
    });
  }
}
