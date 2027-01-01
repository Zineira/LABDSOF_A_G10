import {
  BadGatewayException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/session-token.js';
import { FoundItemsService } from '../found-items/found-items.service.js';
import { LostItemsService } from '../lost-items/lost-items.service.js';
import { ChatService } from './chat.service.js';
import { WorkerClient } from './worker.client.js';

describe('ChatService', () => {
  const member: AuthUser = {
    id: 'user-1',
    role: 'MEMBER',
    name: 'Marta Silva',
  };
  const lostItems = { create: vi.fn() };
  const foundItems = { create: vi.fn().mockResolvedValue({ id: 'found-1' }) };

  beforeEach(() => vi.clearAllMocks());

  function serviceWith(chat: ReturnType<typeof vi.fn>) {
    return new ChatService(
      { chat } as unknown as WorkerClient,
      lostItems as unknown as LostItemsService,
      foundItems as unknown as FoundItemsService,
    );
  }

  it('tells the page when the model did not answer (#223)', async () => {
    const turn = { reply: 'Onde o perdeste?', draft: { kind: 'lost' }, complete: false, usedAi: false };
    const service = serviceWith(
      vi.fn().mockResolvedValueOnce({ ...turn, aiFailed: true }).mockResolvedValueOnce(turn),
    );

    expect(await service.send({ message: 'perdi' }, member)).toMatchObject({ aiFailed: true });
    expect(await service.send({ message: 'perdi' }, member)).not.toHaveProperty('aiFailed');
  });

  it('saves a found item when the worker finishes the conversation', async () => {
    const draft = {
      kind: 'found' as const,
      description: 'telemóvel',
      location: 'bar do F',
      timeDescription: 'hoje às 11h',
      details: 'Samsung preto',
    };
    const service = serviceWith(
      vi.fn().mockResolvedValue({ reply: 'Obrigado!', draft, complete: true, usedAi: true }),
    );

    const result = await service.send({ message: 'Samsung preto' }, member);

    expect(foundItems.create).toHaveBeenCalledWith({
      description: 'telemóvel',
      location: 'bar do F',
      timeDescription: 'hoje às 11h',
      details: 'Samsung preto',
    });
    expect(lostItems.create).not.toHaveBeenCalled();
    expect(result).toEqual({
      reply: 'Obrigado!',
      draft: {},
      usedAi: true,
      saved: { kind: 'found', id: 'found-1' },
    });
  });

  const lostDraft = {
    kind: 'lost' as const,
    description: 'casaco',
    location: 'na sala B201',
    timeDescription: 'ontem à tarde',
    details: 'preto da Zara',
  };
  const report = {
    locations: ['B201'],
    approximateLocation: false,
    lostFrom: '2026-12-03T12:00:00.000Z',
    lostTo: '2026-12-03T18:59:00.000Z',
  };

  it('saves a confirmed lost item like the form, for the member', async () => {
    lostItems.create.mockResolvedValueOnce({ id: 'lost-1' });
    const service = serviceWith(
      vi.fn().mockResolvedValue({ reply: 'Obrigado!', draft: lostDraft, complete: true, usedAi: false, report }),
    );

    const result = await service.send({ message: 'sim' }, member);

    expect(lostItems.create).toHaveBeenCalledWith(
      { description: 'casaco', details: 'preto da Zara', ...report },
      member,
      { location: 'na sala B201', timeDescription: 'ontem à tarde' },
    );
    expect(result.saved).toEqual({ kind: 'lost', id: 'lost-1' });
  });

  it('answers 502 when the worker ends a lost conversation without the place and the time', async () => {
    const service = serviceWith(
      vi.fn().mockResolvedValue({ reply: 'Obrigado!', draft: lostDraft, complete: true, usedAi: false }),
    );

    await expect(service.send({ message: 'sim' }, member)).rejects.toThrow(
      BadGatewayException,
    );
    expect(lostItems.create).not.toHaveBeenCalled();
  });

  it('answers 502 when the place or the time from the worker breaks the form rules', async () => {
    lostItems.create.mockRejectedValueOnce(new BadRequestException());
    const service = serviceWith(
      vi.fn().mockResolvedValue({ reply: 'Obrigado!', draft: lostDraft, complete: true, usedAi: false, report }),
    );

    await expect(service.send({ message: 'sim' }, member)).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('answers 503 when the worker is unreachable', async () => {
    const service = serviceWith(
      vi.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    );

    await expect(service.send({ message: 'olá' }, member)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
