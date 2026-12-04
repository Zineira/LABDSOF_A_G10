import { ServiceUnavailableException } from '@nestjs/common';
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
  const lostItems = { createFromChat: vi.fn() };
  const foundItems = { create: vi.fn().mockResolvedValue({ id: 'found-1' }) };

  function serviceWith(chat: ReturnType<typeof vi.fn>) {
    return new ChatService(
      { chat } as unknown as WorkerClient,
      lostItems as unknown as LostItemsService,
      foundItems as unknown as FoundItemsService,
    );
  }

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
    expect(lostItems.createFromChat).not.toHaveBeenCalled();
    expect(result).toEqual({
      reply: 'Obrigado!',
      draft: {},
      usedAi: true,
      saved: { kind: 'found', id: 'found-1' },
    });
  });

  it('saves a lost item for the member when the worker finishes a lost conversation', async () => {
    lostItems.createFromChat.mockResolvedValueOnce({ id: 'lost-1' });
    const draft = {
      kind: 'lost' as const,
      description: 'casaco',
      location: 'biblioteca',
      timeDescription: 'ontem',
      details: 'preto da Zara',
    };
    const service = serviceWith(
      vi.fn().mockResolvedValue({ reply: 'Obrigado!', draft, complete: true, usedAi: false }),
    );

    const result = await service.send({ message: 'preto da Zara' }, member);

    expect(lostItems.createFromChat).toHaveBeenCalledWith(
      {
        description: 'casaco',
        location: 'biblioteca',
        timeDescription: 'ontem',
        details: 'preto da Zara',
      },
      member,
    );
    expect(result.saved).toEqual({ kind: 'lost', id: 'lost-1' });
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
