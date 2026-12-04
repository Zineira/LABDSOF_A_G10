import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Space, SpacesClient } from './spaces.client.js';
import { SpacesService } from './spaces.service.js';

const SPACES: Space[] = [{ code: 'B201', building: 'B', name: 'Sala B201' }];
const TTL = 60_000;

function setup() {
  const client = { list: vi.fn() };
  const config = new ConfigService({ SPACES_CACHE_TTL_MS: TTL });
  const service = new SpacesService(client as unknown as SpacesClient, config);
  return { client, service };
}

describe('SpacesService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('returns the spaces from the catalogue when it answers', async () => {
    const { client, service } = setup();
    client.list.mockResolvedValue(SPACES);

    await expect(service.list()).resolves.toEqual({
      spaces: SPACES,
      source: 'live',
    });
  });

  it('does not call the catalogue while the cache is fresh', async () => {
    const { client, service } = setup();
    client.list.mockResolvedValue(SPACES);
    await service.list();

    vi.advanceTimersByTime(TTL - 1);
    await expect(service.list()).resolves.toEqual({
      spaces: SPACES,
      source: 'cache',
    });
    expect(client.list).toHaveBeenCalledTimes(1);
  });

  it('calls the catalogue again once the cache is old', async () => {
    const { client, service } = setup();
    client.list.mockResolvedValue(SPACES);
    await service.list();

    vi.advanceTimersByTime(TTL);
    await expect(service.list()).resolves.toMatchObject({ source: 'live' });
    expect(client.list).toHaveBeenCalledTimes(2);
  });

  it('falls back to the last good answer, however old, when the catalogue fails', async () => {
    const { client, service } = setup();
    client.list.mockResolvedValueOnce(SPACES);
    await service.list();

    vi.advanceTimersByTime(10 * TTL);
    client.list.mockRejectedValueOnce(
      new Error('Catálogo de espaços respondeu 503'),
    );
    await expect(service.list()).resolves.toEqual({
      spaces: SPACES,
      source: 'cache',
    });
  });

  it('answers 503 when the catalogue fails and there is no cache', async () => {
    const { client, service } = setup();
    client.list.mockRejectedValue(new Error('timeout'));

    await expect(service.list()).rejects.toThrow(ServiceUnavailableException);
  });
});
