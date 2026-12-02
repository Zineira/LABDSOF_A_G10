import { stripVTControlCharacters } from 'node:util';
import { AppLogger } from './app-logger.js';
import { runWithCorrelationId } from './correlation.js';

// Este ficheiro é igual na api e no worker: mudar nos dois.

describe('AppLogger', () => {
  const write = vi
    .spyOn(process.stdout, 'write')
    .mockImplementation(() => true);

  beforeEach(() => write.mockClear());

  // Sem as cores do modo texto, que dependem do terminal (o CI liga-as).
  function lastLine(): string {
    return stripVTControlCharacters(String(write.mock.calls.at(-1)?.[0]));
  }

  it('writes one JSON line with the correlation id of the request', () => {
    runWithCorrelationId('abc-123', () =>
      new AppLogger().log('request', { route: '/chat', status: 200 }, 'HTTP'),
    );

    expect(JSON.parse(lastLine())).toMatchObject({
      level: 'log',
      context: 'HTTP',
      message: 'request',
      correlationId: 'abc-123',
      route: '/chat',
      status: 200,
    });
  });

  it('writes no correlation id outside a request', () => {
    new AppLogger().log(
      'Nest application successfully started',
      'NestApplication',
    );

    expect(JSON.parse(lastLine())).not.toHaveProperty('correlationId');
  });

  it('masks private fields of the reports', () => {
    new AppLogger().warn('saved', {
      draft: { details: 'Samsung preto' },
      id: 'x',
    });

    const line = lastLine();
    expect(line).not.toContain('Samsung preto');
    expect(JSON.parse(line)).toMatchObject({ draft: '[REDACTED]', id: 'x' });
  });

  it('writes readable text with LOG_FORMAT=text', () => {
    runWithCorrelationId('abc-123', () =>
      new AppLogger('text').log('request', 'HTTP'),
    );

    expect(lastLine()).toContain('[HTTP] request');
    expect(lastLine()).toContain("correlationId: 'abc-123'");
  });
});
