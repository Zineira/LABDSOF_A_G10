import { MetricsController } from './metrics.controller.js';
import { metrics, recordHttpRequest } from './metrics.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

describe('metrics', () => {
  beforeEach(() => metrics.resetMetrics());

  async function text() {
    return new MetricsController().read();
  }

  it('exposes requests and latency in the Prometheus format', async () => {
    recordHttpRequest('POST', '/chat', 200, 0.3);

    const body = await text();
    expect(body).toContain(
      'http_requests_total{method="POST",route="/chat",status="200"} 1',
    );
    // 0,3 s fica abaixo do limite de 0,5 s da NFR-04, e não abaixo de 0,25 s.
    expect(body).toContain(
      'http_request_duration_seconds_bucket{le="0.25",method="POST",route="/chat",status="200"} 0',
    );
    expect(body).toContain(
      'http_request_duration_seconds_bucket{le="0.5",method="POST",route="/chat",status="200"} 1',
    );
  });

  it('groups requests without a route and methods it does not know', async () => {
    recordHttpRequest('BREW', null, 404, 0.01);

    expect(await text()).toContain(
      'http_requests_total{method="OTHER",route="unmatched",status="404"} 1',
    );
  });

  it('includes the metrics of the Node process', async () => {
    expect(await text()).toContain('process_cpu_seconds_total');
  });
});
