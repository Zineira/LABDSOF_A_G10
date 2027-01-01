import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import type {
  FoundItemRegistered,
  LostItemReported,
} from '../src/matching/events.js';
import { MatchingService } from '../src/matching/matching.service.js';
import { PrismaProjectionStore } from '../src/matching/prisma-projection.store.js';
import { FallbackScorer, RuleScorer } from '../src/matching/scoring.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// EN-14: a projeção no schema `matching`, com o utilizador do worker, que só vê esse
// schema. Corre depois de prisma/grant-worker-role.mjs (ver o CI).

/** O DATABASE_URL de administração, com o utilizador e a password do worker. */
function workerUrl(): string {
  const url = new URL(process.env.DATABASE_URL!);
  url.username = process.env.MATCHING_DB_USER ?? 'matching_worker';
  url.password = process.env.MATCHING_DB_PASSWORD!;
  return url.toString();
}

describe('Projection in the matching schema (e2e, EN-14)', () => {
  const clients: PrismaService[] = [];
  const lostReportId = randomUUID();
  const foundItemId = randomUUID();
  const eventIds = [randomUUID(), randomUUID()];

  /** Um worker novo, como depois de um reinício: nada em memória. */
  function freshWorker() {
    const prisma = new PrismaService(workerUrl());
    clients.push(prisma);
    const service = new MatchingService(
      new PrismaProjectionStore(prisma),
      new FallbackScorer(new RuleScorer(14)),
      new ConfigService({ MATCH_WINDOW_DAYS: 14 }),
    );
    return { prisma, service };
  }

  const lost: LostItemReported = {
    type: 'LostItemReported',
    eventId: eventIds[0],
    lostReportId,
    category: 'carregadores',
    description: 'carregador branco',
    locations: ['B201'],
    approximateLocation: false,
    lostBetween: { from: '2026-11-30T12:00:00Z', to: '2026-11-30T18:00:00Z' },
  };
  const found: FoundItemRegistered = {
    type: 'FoundItemRegistered',
    eventId: eventIds[1],
    foundItemId,
    category: 'carregadores',
    description: 'carregador branco com autocolante azul',
    foundLocation: 'B201',
    foundAt: '2026-12-01T09:00:00Z',
  };

  afterAll(async () => {
    const { prisma } = freshWorker();
    await prisma.candidate.deleteMany({ where: { lostReportId } });
    await prisma.projectionEntry.deleteMany({
      where: { id: { in: [lostReportId, foundItemId] } },
    });
    await prisma.processedEvent.deleteMany({
      where: { eventId: { in: [...eventIds, lostReportId] } },
    });
    await Promise.all(clients.map((client) => client.$disconnect()));
  });

  it('still pairs a loss with a found item after the worker restarts', async () => {
    expect(await freshWorker().service.handle(lost)).toEqual([]);

    const afterRestart = freshWorker().service;
    expect(await afterRestart.handle(found)).toMatchObject([
      { lostReportId, foundItemId, score: { origin: 'RULES' } },
    ]);
  });

  it('ignores an event it already handled, even after a restart', async () => {
    const { service } = freshWorker();

    expect(await service.handle(found)).toEqual([]);
    // Um evento novo para o mesmo objeto também não repete a sugestão já publicada.
    const again = randomUUID();
    eventIds.push(again);
    expect(await service.handle({ ...found, eventId: again })).toEqual([]);
  });

  it('scores the pair again when the loss is edited (US-07)', async () => {
    const edited = {
      ...lost,
      eventId: randomUUID(),
      additionalDescription: 'com autocolante azul',
    };
    const repeated = { ...edited, eventId: randomUUID() };
    eventIds.push(edited.eventId, repeated.eventId);

    expect(await freshWorker().service.handle(edited)).toMatchObject([
      { lostReportId, foundItemId },
    ]);
    expect(await freshWorker().service.handle(repeated)).toEqual([]);
  });

  it('erases the copy of a loss and does not take it back (US-04)', async () => {
    const { prisma, service } = freshWorker();
    await service.erase(lostReportId);

    const late = { ...lost, eventId: randomUUID() };
    expect(await freshWorker().service.handle(late)).toEqual([]);

    expect(
      await prisma.projectionEntry.count({ where: { id: lostReportId } }),
    ).toBe(0);
    expect(await prisma.candidate.count({ where: { lostReportId } })).toBe(0);
  });

  it('only reaches the matching schema, never the api tables in cases', async () => {
    const { prisma } = freshWorker();

    await expect(
      prisma.$queryRaw`SELECT count(*) FROM cases.lost_item_reports`,
    ).rejects.toThrow(/permission denied|does not exist/);
    await expect(
      prisma.$executeRaw`CREATE TABLE public.worker_should_not_create (id int)`,
    ).rejects.toThrow(/permission denied/);
  });
});
