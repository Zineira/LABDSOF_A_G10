import { OllamaService } from '../ollama/ollama.service.js';
import { ChatService } from './chat.service.js';
import { Draft } from './draft.js';

function serviceWith(generateJson: ReturnType<typeof vi.fn>) {
  return new ChatService({ generateJson } as unknown as OllamaService);
}

describe('ChatService', () => {
  it('fills several fields from one message and asks a tailored question about the details', async () => {
    const generateJson = vi
      .fn()
      .mockResolvedValueOnce({
        kind: 'lost',
        item: 'mochila azul',
        location: 'B201',
        time: 'ontem à tarde',
      })
      .mockResolvedValueOnce({ question: 'De que marca é a mochila?' });

    const turn = await serviceWith(generateJson).reply(
      {},
      'Perdi a minha mochila azul na B201 ontem à tarde',
    );

    expect(turn).toMatchObject({
      complete: false,
      usedAi: true,
      draft: {
        kind: 'lost',
        description: 'mochila azul',
        location: 'B201',
        timeDescription: 'ontem à tarde',
        asking: 'details',
      },
    });
    expect(turn.reply).toMatch(/^De que marca é a mochila\?/);
  });

  it('finishes the conversation with fixed questions when the model is down', async () => {
    const service = serviceWith(vi.fn().mockRejectedValue(new Error('down')));
    let draft: Draft = {};
    let turn = await service.reply(draft, 'encontrei uma coisa');

    for (const answer of ['umas chaves', 'bar do F', 'hoje às 10h', 'três chaves']) {
      expect(turn.complete).toBe(false);
      expect(turn.usedAi).toBe(false);
      draft = turn.draft;
      turn = await service.reply(draft, answer);
    }

    expect(turn.complete).toBe(true);
    expect(turn.draft).toEqual({
      kind: 'found',
      description: 'umas chaves',
      location: 'bar do F',
      timeDescription: 'hoje às 10h',
      details: 'três chaves',
    });
  });

  it('never sends the private details to the model', async () => {
    const generateJson = vi.fn();
    const turn = await serviceWith(generateJson).reply(
      {
        kind: 'lost',
        description: 'casaco',
        location: 'biblioteca',
        timeDescription: 'ontem',
        asking: 'details',
      },
      'preto, com auriculares no bolso',
    );

    expect(generateJson).not.toHaveBeenCalled();
    expect(turn.complete).toBe(true);
    expect(turn.draft.details).toBe('preto, com auriculares no bolso');
  });

  it('asks again when the answer fits another field instead of the one asked', async () => {
    const generateJson = vi.fn().mockResolvedValue({
      kind: 'unknown',
      item: 'casaco',
      location: '',
      time: '',
    });

    const turn = await serviceWith(generateJson).reply(
      { kind: 'lost', description: 'uma coisa', asking: 'location' },
      'o meu casaco',
    );

    expect(turn.draft.location).toBeUndefined();
    expect(turn.draft.asking).toBe('location');
    expect(turn.reply).toMatch(/^Não percebi bem\. Em que sala/);
  });
});
