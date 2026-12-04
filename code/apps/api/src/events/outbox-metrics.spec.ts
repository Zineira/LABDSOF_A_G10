import { metrics } from '../metrics/metrics.js';
import { watchOutbox } from './outbox-metrics.js';

describe('outbox_pending_events', () => {
  it('shows how many events wait in the outbox', async () => {
    watchOutbox(async () => 4);

    expect(await metrics.metrics()).toContain('outbox_pending_events 4');
  });

  it('has no value (NaN) when the outbox cannot be read', async () => {
    watchOutbox(() => Promise.reject(new Error('sem base de dados')));

    // O prom-client escreve "Nan"; o Prometheus aceita-o como NaN.
    expect(await metrics.metrics()).toMatch(/^outbox_pending_events nan$/im);
  });
});
