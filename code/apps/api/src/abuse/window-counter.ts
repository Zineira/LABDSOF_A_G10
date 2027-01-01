/** Acima disto, apagam-se as chaves que já não contam, para a memória não crescer sem fim. */
const SWEEP_AT = 10_000;

/**
 * Conta o que cada chave (uma pessoa ou um IP) fez numa janela que desliza com o tempo.
 * Fica em memória: chega para uma instância da api e recomeça quando ela arranca. Com
 * várias instâncias, passa para um armazenamento partilhado.
 */
export class WindowCounter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** Quantos segundos faltam até a chave poder voltar a tentar; 0 se já pode. */
  retryAfter(key: string, now: number): number {
    if (this.limit === 0) return 0;
    const recent = this.recent(key, now);
    if (recent.length < this.limit) return 0;
    const oldest = recent[recent.length - this.limit];
    return Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
  }

  add(key: string, now: number): void {
    if (this.limit === 0) return;
    if (this.hits.size >= SWEEP_AT) this.sweep(now);
    this.hits.set(key, [...this.recent(key, now), now]);
  }

  private recent(key: string, now: number): number[] {
    const since = now - this.windowMs;
    return (this.hits.get(key) ?? []).filter((at) => at > since);
  }

  private sweep(now: number) {
    for (const key of this.hits.keys()) {
      if (this.recent(key, now).length === 0) this.hits.delete(key);
    }
  }
}
