import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Validator } from '@seriousme/openapi-schema-validator';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';
import type { AbuseBlocks } from '../abuse/abuse-blocks.js';
import type { AbuseLimits } from '../abuse/abuse-limits.js';
import type { AuthUser } from '../auth/session-token.js';
import { createEvent, type DomainEvent } from '../events/event.js';
import type { OutboxService } from '../events/outbox.service.js';
import { LostItemsService } from '../lost-items/lost-items.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SuggestionValidated } from '../notifications/suggestion-validated.js';

// Testes de contrato (EN-07): os contratos em code/contracts são válidos e os eventos
// que a api publica cumprem-nos. As respostas HTTP verificam-se no
// test/contracts.e2e-spec.ts, contra a base de dados.

const CONTRACTS = join(import.meta.dirname, '../../../../contracts');
const EVENTS_DIR = join(CONTRACTS, 'events');

const EVENT_TYPES = [
  'LostItemReported',
  'LostItemErased',
  'FoundItemRegistered',
  'MatchSuggested',
  'SuggestionValidated',
  'ClaimDecided',
];

function eventValidator() {
  const ajv = new Ajv2020({ allErrors: true });
  addFormats(ajv);
  ajv.addVocabulary(['x-producer', 'x-consumers']);
  for (const file of readdirSync(EVENTS_DIR).filter((f) => f.endsWith('.json')))
    ajv.addSchema(JSON.parse(readFileSync(join(EVENTS_DIR, file), 'utf8')));
  return (type: string) => {
    const validate = ajv.getSchema(
      `https://lostfound.local/contracts/events/${type}.v1.schema.json`,
    );
    if (!validate) throw new Error(`No schema for ${type}`);
    return validate;
  };
}

function schemaOf(type: string) {
  return JSON.parse(
    readFileSync(join(EVENTS_DIR, `${type}.v1.schema.json`), 'utf8'),
  ) as { examples: Record<string, unknown>[] };
}

describe('event contracts', () => {
  const validatorFor = eventValidator();

  it.each(EVENT_TYPES)(
    '%s: the schema compiles and its examples are valid',
    (type) => {
      const validate = validatorFor(type);
      for (const example of schemaOf(type).examples) {
        expect(validate(example), JSON.stringify(validate.errors)).toBe(true);
      }
    },
  );

  it.each(EVENT_TYPES)(
    '%s: rejects fields outside the contract, such as personal data',
    (type) => {
      const validate = validatorFor(type);
      const [example] = schemaOf(type).examples;
      expect(validate({ ...example, email: 'pessoa@isep.ipp.pt' })).toBe(false);
    },
  );

  it.each(EVENT_TYPES)('%s: requires the common envelope', (type) => {
    const validate = validatorFor(type);
    const [example] = schemaOf(type).examples;
    const { eventId: _eventId, ...withoutId } = example;
    expect(validate(withoutId)).toBe(false);
  });

  it('the SuggestionValidated event built by the api meets the contract', () => {
    const event = createEvent<SuggestionValidated>({
      type: 'SuggestionValidated',
      correlationId: 'abc-123',
      suggestionId: '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e',
      lostReportId: '6f1f1c62-2d5e-4c8e-9f4a-3f0b6d7a8e01',
      foundItemId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
      caseCode: 'CASO-K7Q4MZ',
      dropOffPoint: { name: 'Portaria H', openingHours: 'dias úteis, 8h–20h' },
    });
    const validate = validatorFor('SuggestionValidated');
    expect(validate(event), JSON.stringify(validate.errors)).toBe(true);
  });

  it('the LostItemReported event built by the api meets the contract', async () => {
    const events: DomainEvent[] = [];
    const tx = {
      lostItemReport: {
        create: ({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({
            ...data,
            id: '6f1f1c62-2d5e-4c8e-9f4a-3f0b6d7a8e01',
            status: 'OPEN',
            location: null,
            timeDescription: null,
            details: data.details ?? null,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
      },
    };
    const service = new LostItemsService(
      {
        $transaction: (work: (t: typeof tx) => Promise<unknown>) => work(tx),
      } as unknown as PrismaService,
      {
        add: (_tx: unknown, event: DomainEvent) => {
          events.push(event);
          return Promise.resolve();
        },
      } as unknown as OutboxService,
      { openLostReports: 0 } as AbuseLimits,
      {} as AbuseBlocks,
    );
    const member = { id: 'user-1', role: 'MEMBER', name: 'Marta' } as AuthUser;

    await service.create(
      {
        description: 'carregador branco',
        details: 'tem um autocolante azul',
        locations: ['B201', 'B202'],
        approximateLocation: true,
        lostFrom: '2026-12-03T13:00:00.000Z',
        lostTo: '2026-12-03T17:00:00.000Z',
      },
      member,
    );

    const validate = validatorFor('LostItemReported');
    expect(events).toHaveLength(1);
    expect(validate(events[0]), JSON.stringify(validate.errors)).toBe(true);
  });
});

describe('HTTP contracts (OpenAPI)', () => {
  const documents = ['api.yaml', 'worker.yaml'].map((file) => ({
    file,
    doc: parse(readFileSync(join(CONTRACTS, 'openapi', file), 'utf8')) as {
      paths: Record<string, Record<string, Record<string, unknown>>>;
    },
  }));

  it.each(documents)(
    '$file is a valid OpenAPI 3.1 document',
    async ({ doc }) => {
      const result = await new Validator().validate(doc);
      expect(result.valid, JSON.stringify(result.errors)).toBe(true);
    },
  );

  it.each(documents)(
    '$file: every operation states its owner slice and status',
    ({ doc }) => {
      for (const [path, item] of Object.entries(doc.paths)) {
        for (const [method, operation] of Object.entries(item)) {
          const where = `${method.toUpperCase()} ${path}`;
          expect(operation['x-slice'], where).toMatch(/^F[1-5]$/);
          expect(['implemented', 'planned'], where).toContain(
            operation['x-status'],
          );
        }
      }
    },
  );
});
