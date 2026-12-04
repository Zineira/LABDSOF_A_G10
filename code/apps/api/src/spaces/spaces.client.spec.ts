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

  it('asks SPACES_URL for the spaces', async () => {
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

  it('fails when the catalogue answers with an error', async () => {
    respond(503, { error: 'Service Unavailable' });
    await expect(client.list()).rejects.toThrow('503');
  });

  it('fails when the answer is not a list of spaces', async () => {
    respond(200, [{ code: 'B201' }]);
    await expect(client.list()).rejects.toThrow('inválida');
  });
});
