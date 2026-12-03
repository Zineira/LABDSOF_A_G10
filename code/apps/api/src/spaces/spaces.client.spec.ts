import { ConfigService } from '@nestjs/config';
import { SpacesClient } from './spaces.client.js';

const client = new SpacesClient(
  new ConfigService({ SPACES_URL: 'http://spaces-sim:4000' }),
);

function respond(status: number, body: unknown) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

describe('SpacesClient', () => {
  afterEach(() => vi.restoreAllMocks());

  it('pede os espaços ao SPACES_URL', async () => {
    const fetchSpy = respond(200, [
      { code: 'B201', building: 'B', name: 'Sala B201' },
    ]);

    await expect(client.list()).resolves.toEqual([
      { code: 'B201', building: 'B', name: 'Sala B201' },
    ]);
    expect(fetchSpy).toHaveBeenCalledWith(
      'http://spaces-sim:4000/spaces',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('falha quando o catálogo responde com erro', async () => {
    respond(503, { error: 'Service Unavailable' });
    await expect(client.list()).rejects.toThrow('503');
  });

  it('falha quando a resposta não é uma lista de espaços', async () => {
    respond(200, [{ code: 'B201' }]);
    await expect(client.list()).rejects.toThrow('inválida');
  });
});
