/** Lançado a quem esperou demasiado pela sua vez. */
export class WaitedTooLongError extends Error {
  constructor(ms: number) {
    super(`O modelo esteve ocupado mais de ${ms / 1000} s`);
  }
}

type Waiting = { priority: number; start: () => void };

/**
 * Uma tarefa de cada vez, a começar pela de maior prioridade. Quem não chega à sua vez
 * dentro do tempo desiste com `WaitedTooLongError`, sem começar.
 */
export class Turns {
  private readonly waiting: Waiting[] = [];
  private busy = false;

  constructor(private readonly maxWaitMs: number) {}

  async run<T>(priority: number, task: () => Promise<T>): Promise<T> {
    await new Promise<void>((resolve, reject) => {
      const turn: Waiting = {
        priority,
        start: () => {
          clearTimeout(timer);
          resolve();
        },
      };
      const timer = setTimeout(() => {
        this.waiting.splice(this.waiting.indexOf(turn), 1);
        reject(new WaitedTooLongError(this.maxWaitMs));
      }, this.maxWaitMs);
      this.waiting.push(turn);
      // Espera pelos outros pares do mesmo evento, para começar pelo melhor e não pelo primeiro.
      setImmediate(() => this.next());
    });
    try {
      return await task();
    } finally {
      this.busy = false;
      this.next();
    }
  }

  private next(): void {
    if (this.busy || this.waiting.length === 0) return;
    const best = this.waiting.reduce((a, b) =>
      b.priority > a.priority ? b : a,
    );
    this.waiting.splice(this.waiting.indexOf(best), 1);
    this.busy = true;
    best.start();
  }
}
