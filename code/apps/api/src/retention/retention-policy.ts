import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const DAY_MS = 24 * 60 * 60_000;

/**
 * Os prazos de retenção (US-25, regra 15 do doc 04). Cada um muda-se por variável de
 * ambiente, em dias, e 0 desliga-o. Os valores por omissão são uma proposta da equipa.
 */
@Injectable()
export class RetentionPolicy {
  /** Um objeto em custódia sem ser reclamado, desde o registo na portaria. */
  readonly unclaimedItemDays: number;
  /** Depois de avisar o dono, quanto se espera por ele antes de dar destino ao objeto. */
  readonly noticeGraceDays: number;
  /** Uma perda aberta sem correspondência, desde o registo. */
  readonly openReportDays: number;
  /** Um caso fechado, desde o fecho até se anonimizar. */
  readonly closedCaseDays: number;
  /** Categorias que vão para descarte; as outras vão para doação. */
  readonly discardCategories: ReadonlySet<string>;
  /** De quanto em quanto tempo corre a tarefa; 0 desliga-a. */
  readonly intervalMs: number;

  constructor(config: ConfigService) {
    const read = (name: string, fallback: number) => {
      const raw = config.get<string>(name);
      if (raw === undefined || raw === '') return fallback;
      const value = Number(raw);
      // Um prazo mal escrito não pode apagar dados: a api não arranca.
      if (!Number.isInteger(value) || value < 0) {
        throw new Error(`${name} tem de ser um número inteiro, 0 ou mais`);
      }
      return value;
    };
    this.unclaimedItemDays = read('RETENTION_UNCLAIMED_ITEM_DAYS', 180);
    this.noticeGraceDays = read('RETENTION_NOTICE_GRACE_DAYS', 30);
    this.openReportDays = read('RETENTION_OPEN_REPORT_DAYS', 180);
    this.closedCaseDays = read('RETENTION_CLOSED_CASE_DAYS', 90);
    this.intervalMs = read('RETENTION_INTERVAL_HOURS', 6) * 60 * 60_000;
    this.discardCategories = new Set(
      (config.get<string>('RETENTION_DISCARD_CATEGORIES') || 'chaves,cartoes')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    );
  }

  destinationOf(categoryId: string): 'DONATED' | 'DISCARDED' {
    return this.discardCategories.has(categoryId) ? 'DISCARDED' : 'DONATED';
  }
}

/** O instante `days` dias antes de `now`. */
export function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}
