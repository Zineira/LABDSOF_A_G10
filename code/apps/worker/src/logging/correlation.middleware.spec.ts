import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { metrics } from '../metrics/metrics.js';
import { getCorrelationId } from './correlation.js';
import { CorrelationMiddleware } from './correlation.middleware.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

describe('CorrelationMiddleware', () => {
  const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  const error = vi
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => {});

  beforeEach(() => {
    vi.clearAllMocks();
    metrics.resetMetrics();
  });

  /** As séries do contador de pedidos, com as labels de cada uma. */
  async function counted() {
    const metric = metrics.getSingleMetric('http_requests_total');
    const { values } = await metric!.get();
    return values.map(({ labels, value }) => ({ ...labels, value }));
  }

  function request(headers: Record<string, string> = {}) {
    return {
      method: 'GET',
      url: '/lost-items/0b6f1f0e-1111-4222-8333-444455556666?x=1',
      headers,
    } as unknown as Request;
  }

  function response() {
    const res = new EventEmitter() as EventEmitter & {
      statusCode: number;
      setHeader: ReturnType<typeof vi.fn>;
    };
    res.statusCode = 200;
    res.setHeader = vi.fn();
    return res;
  }

  /** Corre o middleware e termina a resposta com o estado e a rota dados. */
  function handle(
    status: number,
    route?: string,
    headers?: Record<string, string>,
  ) {
    const req = request(headers);
    const res = response();
    let idInNext: string | undefined;
    new CorrelationMiddleware().use(req, res as unknown as Response, () => {
      idInNext = getCorrelationId();
    });
    if (route) {
      (req as { route?: { path: string } }).route = { path: route };
    }
    res.statusCode = status;
    res.emit('finish');
    return { res, idInNext };
  }

  it('reuses the id received, returns it and keeps it for the rest of the request', () => {
    const { res, idInNext } = handle(200, '/lost-items/:id', {
      'x-correlation-id': 'abc-123',
    });

    expect(res.setHeader).toHaveBeenCalledWith('x-correlation-id', 'abc-123');
    expect(idInNext).toBe('abc-123');
  });

  it('creates an id when the request has none', () => {
    const { res, idInNext } = handle(200, '/lost-items/:id');

    expect(idInNext).toEqual(expect.any(String));
    expect(res.setHeader).toHaveBeenCalledWith('x-correlation-id', idInNext);
  });

  it('logs the route and never the url', () => {
    handle(200, '/lost-items/:id');

    expect(log).toHaveBeenCalledWith('request', {
      method: 'GET',
      route: '/lost-items/:id',
      status: 200,
      durationMs: expect.any(Number),
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain('0b6f1f0e');
  });

  it('logs a client error as a warning and a server error as an error', () => {
    handle(404);
    handle(503, '/chat');

    expect(warn).toHaveBeenCalledWith(
      'request',
      expect.objectContaining({ route: null, status: 404 }),
    );
    expect(error).toHaveBeenCalledWith(
      'request',
      expect.objectContaining({ route: '/chat', status: 503 }),
    );
    expect(log).not.toHaveBeenCalled();
  });

  it('skips health checks that pass but logs those that fail', () => {
    handle(200, '/health');
    expect(log).not.toHaveBeenCalled();

    handle(503, '/health');
    expect(error).toHaveBeenCalledWith(
      'request',
      expect.objectContaining({ route: '/health', status: 503 }),
    );
  });

  it('counts each request by route, and unmatched when there is no route', async () => {
    handle(200, '/lost-items/:id');
    handle(200, '/lost-items/:id');
    handle(404);

    expect(await counted()).toEqual(
      expect.arrayContaining([
        { method: 'GET', route: '/lost-items/:id', status: '200', value: 2 },
        { method: 'GET', route: 'unmatched', status: '404', value: 1 },
      ]),
    );
  });

  it('leaves health checks and metric reads out of the metrics', async () => {
    handle(200, '/health');
    handle(503, '/health');
    handle(200, '/metrics');

    expect(await counted()).toEqual([]);
    expect(log).not.toHaveBeenCalled();
  });
});
