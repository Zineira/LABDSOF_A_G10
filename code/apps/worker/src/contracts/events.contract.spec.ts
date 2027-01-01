import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { createEvent, type DomainEvent } from '../events/event.js';
import type {
  FoundItemRegistered,
  LostItemErased,
  LostItemReported,
} from '../matching/events.js';
import { RULES_VERSION, type Score } from '../matching/scoring.js';

// Testes de contrato (EN-07) do lado do worker: os exemplos dos eventos que o worker
// consome cabem nos seus tipos, e o MatchSuggested que publica cumpre o contrato.

const EVENTS_DIR = join(import.meta.dirname, '../../../../contracts/events');

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
ajv.addVocabulary(['x-producer', 'x-consumers']);
for (const file of readdirSync(EVENTS_DIR).filter((f) => f.endsWith('.json')))
  ajv.addSchema(JSON.parse(readFileSync(join(EVENTS_DIR, file), 'utf8')));

function validatorFor(type: string) {
  const validate = ajv.getSchema(
    `https://lostfound.local/contracts/events/${type}.v1.schema.json`,
  );
  if (!validate) throw new Error(`No schema for ${type}`);
  return validate;
}

function examplesOf<E>(type: string): E[] {
  return (
    JSON.parse(
      readFileSync(join(EVENTS_DIR, `${type}.v1.schema.json`), 'utf8'),
    ) as {
      examples: E[];
    }
  ).examples;
}

/** O evento que o worker publica quando um par passa o limiar (US-12.2). */
type MatchSuggested = DomainEvent<'MatchSuggested'> & {
  lostReportId: string;
  foundItemId: string;
  score: Score;
};

describe('event contracts in the worker', () => {
  it('the LostItemReported examples have the fields matching uses', () => {
    for (const event of examplesOf<LostItemReported>('LostItemReported')) {
      expect(event.lostReportId).toEqual(expect.any(String));
      expect(event.locations.length).toBeGreaterThan(0);
      expect(typeof event.approximateLocation).toBe('boolean');
      expect(Date.parse(event.lostBetween.from)).not.toBeNaN();
      expect(Date.parse(event.lostBetween.to)).not.toBeNaN();
    }
  });

  it('the LostItemErased examples only say which loss to erase (US-04)', () => {
    for (const event of examplesOf<LostItemErased>('LostItemErased')) {
      expect(event.lostReportId).toEqual(expect.any(String));
    }
  });

  it('the FoundItemRegistered examples have the fields matching uses', () => {
    for (const event of examplesOf<FoundItemRegistered>(
      'FoundItemRegistered',
    )) {
      expect(event.foundItemId).toEqual(expect.any(String));
      expect(event.description.length).toBeGreaterThan(0);
      expect(Date.parse(event.foundAt)).not.toBeNaN();
    }
  });

  it('the MatchSuggested event built by the worker meets the contract', () => {
    const score: Score = {
      value: 0.82,
      origin: 'RULES',
      version: RULES_VERSION,
      explanation: 'Mesma categoria e sala; datas compatíveis.',
    };
    const event = createEvent<MatchSuggested>({
      type: 'MatchSuggested',
      correlationId: 'abc-123',
      lostReportId: '6f1f1c62-2d5e-4c8e-9f4a-3f0b6d7a8e01',
      foundItemId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
      score,
    });
    const validate = validatorFor('MatchSuggested');
    expect(validate(event), JSON.stringify(validate.errors)).toBe(true);
  });

  it('a MatchSuggested event with the owner identity breaks the contract', () => {
    const [example] = examplesOf<Record<string, unknown>>('MatchSuggested');
    expect(
      validatorFor('MatchSuggested')({
        ...example,
        ownerEmail: 'pessoa@isep.ipp.pt',
      }),
    ).toBe(false);
  });
});
