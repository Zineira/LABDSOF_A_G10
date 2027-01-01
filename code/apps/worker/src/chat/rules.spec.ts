import { readFileSync } from 'node:fs';
import type { Field } from './draft.js';
import {
  asksAgain,
  extractByRules,
  saysOnlyWhereAndWhen,
  splitContents,
} from './rules.js';

describe('extractByRules', () => {
  it('takes the object, the place and the time from one sentence (#223)', () => {
    expect(
      extractByRules(
        'Perdi uma garrafa azul da Decathlon ontem à tarde na biblioteca',
      ),
    ).toEqual({
      description: 'garrafa azul da Decathlon',
      location: 'biblioteca',
      timeDescription: 'ontem à tarde',
    });
  });

  it.each([
    [
      'Esqueci-me do meu casaco na B201',
      { description: 'casaco', location: 'B201' },
    ],
    [
      'Encontrei umas chaves no bar do F hoje às 10h',
      {
        description: 'chaves',
        location: 'bar do F',
        timeDescription: 'hoje às 10h',
      },
    ],
    // O cartão é da biblioteca, não se perdeu lá.
    ['perdi o cartão da biblioteca', { description: 'cartão da biblioteca' }],
    // «Segunda» não é sempre um dia.
    ['Perdi a minha segunda mochila', { description: 'segunda mochila' }],
    ['Olá, perdi uma coisa', {}],
    ['bom dia', {}],
    ['Não perdi nada', {}],
  ])('reads "%s"', (message, expected) => {
    expect(extractByRules(message)).toEqual(expected);
  });

  it('takes what is left as the answer to the question', () => {
    expect(
      extractByRules('um estojo azul que deixei na B201', 'description'),
    ).toEqual({ description: 'um estojo azul', location: 'B201' });
    expect(
      extractByRules('ao pé da máquina de café, ontem', 'location'),
    ).toEqual({
      location: 'ao pé da máquina de café',
      timeDescription: 'ontem',
    });
    expect(extractByRules('foi ontem', 'location')).toEqual({
      timeDescription: 'ontem',
    });
  });

  // O dataset é sintético e tem poucas formas de dizer as coisas: isto só garante que as
  // regras não pioram, não diz como se portam com pessoas (EV-03).
  it('gets every field of the Portuguese conversations of the dataset (EV-01)', () => {
    type Expected = { item: string; location: string; time: string };
    type Conversation = {
      conversationId: string;
      group: string;
      turns: {
        asking: Field | null;
        message: string;
        expected: Expected | null;
      }[];
    };
    const path = new URL(
      '../../../../../eval/dataset/conversations.jsonl',
      import.meta.url,
    );
    const conversations = readFileSync(path, 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Conversation)
      .filter(({ group }) => group !== 'english');

    let checked = 0;
    for (const { conversationId, turns } of conversations) {
      for (const { asking, message, expected } of turns) {
        // A resposta a «Que objeto perdeste?» é a mensagem inteira, sem regras.
        if (!expected || asking === 'description') continue;
        checked += 1;
        expect({
          conversationId,
          ...extractByRules(message, asking ?? undefined),
        }).toEqual({
          conversationId,
          ...(expected.item && { description: expected.item }),
          ...(expected.location && { location: expected.location }),
          ...(expected.time && { timeDescription: expected.time }),
        });
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});

describe('splitContents', () => {
  it.each([
    [
      'carteira com 50 euros e o cartão de cidadão do João',
      'carteira',
      'com 50 euros e o cartão de cidadão do João',
    ],
    [
      'mochila azul da Nike, que tinha o portátil',
      'mochila azul da Nike',
      'que tinha o portátil',
    ],
    // Não é o que tinha dentro.
    ['casaco com capuz', 'casaco com capuz', undefined],
    ['carteira preta', 'carteira preta', undefined],
  ])('splits "%s"', (text, description, details) => {
    expect(splitContents(text)).toEqual({ description, details });
  });
});

describe('saysOnlyWhereAndWhen', () => {
  it.each([
    'na B204, ontem à tarde',
    'foi na sala B201',
    'hoje às 10h',
    'no bar do edifício F',
  ])('needs no model for "%s"', (message) =>
    expect(saysOnlyWhereAndWhen(message)).toBe(true),
  );

  it.each([
    'na B204, e era azul',
    'ao pé da máquina de café',
    'não sei',
    'o meu casaco',
  ])('leaves "%s" to the model', (message) =>
    expect(saysOnlyWhereAndWhen(message)).toBe(false),
  );
});

describe('asksAgain', () => {
  it('notices a question about a colour or a brand already said', () => {
    expect(asksAgain('Qual é a cor da garrafa?', 'garrafa azul')).toBe(true);
    expect(asksAgain('De que marca é?', 'garrafa da Decathlon')).toBe(true);
    expect(asksAgain('De que marca é?', 'garrafa azul')).toBe(false);
    expect(asksAgain('Tem autocolantes?', 'garrafa azul da Decathlon')).toBe(
      false,
    );
  });
});
