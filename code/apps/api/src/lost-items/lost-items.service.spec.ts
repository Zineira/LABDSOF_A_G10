import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { AbuseBlocks } from '../abuse/abuse-blocks.js';
import type { AbuseLimits } from '../abuse/abuse-limits.js';
import type { AuthUser } from '../auth/session-token.js';
import type { DomainEvent } from '../events/event.js';
import type { OutboxService } from '../events/outbox.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { CreateLostItemDto } from './dto/create-lost-item.dto.js';
import { LostItemsService } from './lost-items.service.js';

const member: AuthUser = {
  id: '00000000-0000-4000-8000-000000000001',
  role: 'MEMBER',
  name: 'Marta Silva',
};
const otherMember: AuthUser = {
  id: '00000000-0000-4000-8000-000000000002',
  role: 'MEMBER',
  name: 'Outro membro',
};
const guard: AuthUser = {
  id: '00000000-0000-4000-8000-000000000011',
  role: 'GUARD',
  name: 'Rosa Santos',
};

const REPORT_ID = '6f1f1c62-2d5e-4c8e-9f4a-3f0b6d7a8e01';

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: REPORT_ID,
    ownerId: member.id,
    status: 'OPEN',
    description: 'carregador branco',
    locations: ['B201'],
    approximateLocation: false,
    lostFrom: new Date('2026-12-03T13:00:00.000Z'),
    lostTo: new Date('2026-12-03T17:00:00.000Z'),
    location: null,
    timeDescription: null,
    details: null,
    createdAt: new Date('2026-12-03T17:05:00.000Z'),
    updatedAt: new Date('2026-12-03T17:05:00.000Z'),
    ...overrides,
  };
}

/** Um LostItemsService com o Prisma e o outbox falsos. Guarda os eventos publicados. */
function setup({ open = 0, limit = 10 } = {}) {
  const events: DomainEvent[] = [];
  const blocks = { record: vi.fn() };
  const tx = {
    $executeRaw: vi.fn().mockResolvedValue(1),
    lostItemReport: {
      count: vi.fn().mockResolvedValue(open),
      updateMany: vi.fn(() => Promise.resolve({ count: 1 })),
      findUnique: vi.fn(() => Promise.resolve(row())),
      findUniqueOrThrow: vi.fn(() => Promise.resolve(row())),
      create: vi.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve(row(data)),
      ),
    },
  };
  const prisma = {
    $transaction: vi.fn((work: (t: typeof tx) => Promise<unknown>) => work(tx)),
    lostItemReport: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
      create: tx.lostItemReport.create,
    },
    user: { findUnique: vi.fn() },
  };
  const outbox = {
    add: vi.fn((_tx: unknown, event: DomainEvent) => {
      events.push(event);
      return Promise.resolve();
    }),
  };
  const service = new LostItemsService(
    prisma as unknown as PrismaService,
    outbox as unknown as OutboxService,
    { openLostReports: limit } as AbuseLimits,
    blocks as unknown as AbuseBlocks,
  );
  return { service, prisma, tx, outbox, events, blocks };
}

function form(overrides: Partial<CreateLostItemDto> = {}): CreateLostItemDto {
  return {
    description: 'carregador branco',
    locations: ['B201'],
    lostFrom: '2026-12-03T13:00:00.000Z',
    lostTo: '2026-12-03T17:00:00.000Z',
    ...overrides,
  };
}

describe('LostItemsService', () => {
  describe('create', () => {
    it('refuses another report when the person already has the maximum open (US-23)', async () => {
      const { service, tx, events, blocks } = setup({ open: 10 });

      await expect(service.create(form(), member)).rejects.toThrow(
        'Já tens 10 perdas em aberto',
      );
      expect(tx.lostItemReport.count).toHaveBeenCalledWith({
        where: { ownerId: member.id, status: 'OPEN' },
      });
      expect(tx.lostItemReport.create).not.toHaveBeenCalled();
      expect(events).toEqual([]);
      expect(blocks.record).toHaveBeenCalledExactlyOnceWith(
        'open_reports',
        member.id,
      );
    });

    it('accepts the last report below the maximum', async () => {
      const { service } = setup({ open: 9 });

      await expect(service.create(form(), member)).resolves.toMatchObject({
        status: 'OPEN',
      });
    });

    it('stores the report for the member and publishes LostItemReported in the same transaction', async () => {
      const { service, tx, outbox, events } = setup();

      const report = await service.create(
        form({
          locations: ['B201', 'B202'],
          approximateLocation: true,
          details: 'tem um autocolante azul',
        }),
        member,
      );

      expect(tx.lostItemReport.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            ownerId: member.id,
            locations: ['B201', 'B202'],
            approximateLocation: true,
          }),
        }),
      );
      expect(outbox.add).toHaveBeenCalledWith(tx, expect.anything());
      expect(events).toEqual([
        expect.objectContaining({
          type: 'LostItemReported',
          lostReportId: report.id,
          description: 'carregador branco',
          additionalDescription: 'tem um autocolante azul',
          locations: ['B201', 'B202'],
          approximateLocation: true,
          lostBetween: {
            from: '2026-12-03T13:00:00.000Z',
            to: '2026-12-03T17:00:00.000Z',
          },
        }),
      ]);
      expect(report).toMatchObject({
        status: 'OPEN',
        lostBetween: {
          from: new Date('2026-12-03T13:00:00.000Z'),
          to: new Date('2026-12-03T17:00:00.000Z'),
        },
      });
    });

    it('never puts the owner in the event', async () => {
      const { service, events } = setup();

      await service.create(form(), member);

      expect(JSON.stringify(events)).not.toContain(member.id);
      expect(JSON.stringify(events)).not.toContain(member.name);
    });

    it('removes personal data from the text that goes in the event, but keeps it in the report', async () => {
      const { service, events } = setup();

      const report = await service.create(
        form({
          description: 'mochila azul, contacto ana.silva@isep.ipp.pt',
          details: 'tem um papel com o 912 345 678',
        }),
        member,
      );

      expect(events[0]).toMatchObject({
        description: 'mochila azul, contacto [removido]',
        additionalDescription: 'tem um papel com o [removido]',
      });
      expect(report.description).toBe(
        'mochila azul, contacto ana.silva@isep.ipp.pt',
      );
    });

    it('keeps each location once and treats a missing approximateLocation as exact', async () => {
      const { service, events } = setup();

      await service.create(form({ locations: ['B201', 'B201'] }), member);

      expect(events[0]).toMatchObject({
        locations: ['B201'],
        approximateLocation: false,
      });
      expect(events[0]).not.toHaveProperty('additionalDescription');
    });

    it.each([
      ['free text', ['bar do parque']],
      ['only the building', ['B']],
      ['two rooms', ['B201', 'B202']],
    ])(
      'marks %s as approximate even when the client says it is exact',
      async (_case, locations) => {
        const { service, events } = setup();

        await service.create(
          form({ locations, approximateLocation: false }),
          member,
        );

        expect(events[0]).toMatchObject({ approximateLocation: true });
      },
    );

    it('keeps the text in the event within 500 characters after removing personal data', async () => {
      const { service, events } = setup();
      const description = `${'a'.repeat(490)} x@y.pt`;

      await service.create(form({ description }), member);

      expect(
        (events[0] as unknown as { description: string }).description,
      ).toHaveLength(500);
    });

    it('rejects an interval that ends before it starts', async () => {
      const { service, outbox } = setup();

      await expect(
        service.create(
          form({
            lostFrom: '2026-12-03T17:00:00.000Z',
            lostTo: '2026-12-03T13:00:00.000Z',
          }),
          member,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(outbox.add).not.toHaveBeenCalled();
    });

    it('rejects an interval that ends in the future', async () => {
      const { service } = setup();
      const tomorrow = new Date(Date.now() + 86_400_000).toISOString();

      await expect(
        service.create(form({ lostTo: tomorrow }), member),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('create from the assistant (US-05)', () => {
    it('also keeps the place and the time as the person said them, and publishes the event', async () => {
      const { service, tx, outbox } = setup();

      await service.create(form(), member, {
        location: 'na sala B201',
        timeDescription: 'ontem à tarde',
      });

      expect(tx.lostItemReport.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            ownerId: member.id,
            location: 'na sala B201',
            timeDescription: 'ontem à tarde',
          }),
        }),
      );
      expect(outbox.add).toHaveBeenCalledTimes(1);
    });
  });

  describe('update (US-07)', () => {
    it('updates only my open report and publishes LostItemReported again', async () => {
      const { service, tx, events } = setup();

      await service.update(REPORT_ID, form({ details: 'capa azul' }), member);

      expect(tx.lostItemReport.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: REPORT_ID, ownerId: member.id, status: 'OPEN' },
          data: expect.objectContaining({
            details: 'capa azul',
            location: null,
            timeDescription: null,
          }),
        }),
      );
      expect(events).toMatchObject([
        { type: 'LostItemReported', lostReportId: REPORT_ID },
      ]);
    });

    it('answers 409 when the report is no longer open, and publishes nothing', async () => {
      const { service, tx, events } = setup();
      tx.lostItemReport.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.update(REPORT_ID, form(), member)).rejects.toThrow(
        ConflictException,
      );
      expect(events).toEqual([]);
    });

    it('answers 404 to another member', async () => {
      const { service, tx } = setup();
      tx.lostItemReport.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.update(REPORT_ID, form(), otherMember),
      ).rejects.toThrow(NotFoundException);
    });

    it('validates the form as on create', async () => {
      const { service, tx } = setup();

      await expect(
        service.update(
          REPORT_ID,
          form({ lostFrom: '2026-12-03T18:00:00.000Z' }),
          member,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(tx.lostItemReport.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('findFor', () => {
    it('returns the report to its owner, without the owner', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.findUnique.mockResolvedValue(row());

      const report = await service.findFor(REPORT_ID, member);

      expect(report.id).toBe(REPORT_ID);
      expect(report).not.toHaveProperty('ownerId');
    });

    it('answers 404 to another member, as if the report did not exist', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.findUnique.mockResolvedValue(row());

      await expect(service.findFor(REPORT_ID, otherMember)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns any report to the guard', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.findUnique.mockResolvedValue(row());

      await expect(service.findFor(REPORT_ID, guard)).resolves.toMatchObject({
        id: REPORT_ID,
      });
    });

    it('answers 404 when the report does not exist', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.findUnique.mockResolvedValue(null);

      await expect(service.findFor(REPORT_ID, member)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('ownerOf', () => {
    it('finds the owner of the report, with the email for the notice', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.findUnique.mockResolvedValue({
        ownerId: member.id,
        description: 'Garrafa azul',
      });
      prisma.user.findUnique.mockResolvedValue({
        id: member.id,
        name: member.name,
        email: 'membro@lostfound.local',
      });

      await expect(service.ownerOf(REPORT_ID)).resolves.toEqual({
        id: member.id,
        name: member.name,
        email: 'membro@lostfound.local',
        description: 'Garrafa azul',
      });
      expect(prisma.lostItemReport.findUnique).toHaveBeenCalledTimes(1);
      expect(prisma.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: member.id } }),
      );
    });

    it('has no owner for a report from before the login', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.findUnique.mockResolvedValue({ ownerId: null });

      await expect(service.ownerOf(REPORT_ID)).resolves.toBeNull();
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('has no owner when the owner no longer exists, without throwing', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.findUnique.mockResolvedValue({
        ownerId: member.id,
        description: 'Garrafa azul',
      });
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.ownerOf(REPORT_ID)).resolves.toBeNull();
    });

    it('has no owner for an id that is not a UUID, without asking the database', async () => {
      const { service, prisma } = setup();

      await expect(service.ownerOf('lost-1')).resolves.toBeNull();
      expect(prisma.lostItemReport.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('listMine', () => {
    it('lists only my reports, newest first', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.findMany.mockResolvedValue([row()]);

      await service.listMine(member);

      expect(prisma.lostItemReport.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ownerId: member.id },
          orderBy: { createdAt: 'desc' },
        }),
      );
    });

    it('shows the case code and the desk only while there is a possible match', async () => {
      const { service, prisma } = setup();
      const desk = {
        caseCode: 'CASO-K7Q4MZ',
        dropOffPointName: 'Portaria H',
        dropOffPointHours: 'Todos os dias, 24 horas',
      };
      prisma.lostItemReport.findMany.mockResolvedValue([
        row({ status: 'POSSIBLE_MATCH', ...desk }),
        row({ status: 'RESOLVED', ...desk }),
      ]);

      const [possibleMatch, resolved] = await service.listMine(member);

      expect(possibleMatch).toMatchObject({
        caseCode: 'CASO-K7Q4MZ',
        dropOffPoint: {
          name: 'Portaria H',
          openingHours: 'Todos os dias, 24 horas',
        },
      });
      expect(resolved).toMatchObject({ caseCode: null, dropOffPoint: null });
      expect(possibleMatch).not.toHaveProperty('ownerId');
      expect(possibleMatch).not.toHaveProperty('details');
    });
  });

  describe('markPossibleMatch', () => {
    const validated = {
      type: 'SuggestionValidated' as const,
      eventId: '7e8f9a0b-1c2d-4e3f-8a4b-5c6d7e8f9a0b',
      occurredAt: '2026-12-04T09:15:00.000Z',
      suggestionId: '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e',
      lostReportId: REPORT_ID,
      foundItemId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
      caseCode: 'CASO-K7Q4MZ',
      dropOffPoint: {
        name: 'Portaria H',
        openingHours: 'Todos os dias, 24 horas',
      },
    };

    it('moves an open report to POSSIBLE_MATCH with the case code and the desk', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.updateMany.mockResolvedValue({ count: 1 });

      await expect(service.markPossibleMatch(validated)).resolves.toBe(true);

      expect(prisma.lostItemReport.updateMany).toHaveBeenCalledWith({
        where: { id: REPORT_ID, status: 'OPEN' },
        data: {
          status: 'POSSIBLE_MATCH',
          caseCode: 'CASO-K7Q4MZ',
          dropOffPointName: 'Portaria H',
          dropOffPointHours: 'Todos os dias, 24 horas',
        },
      });
    });

    it('leaves a report that is not open as it is', async () => {
      const { service, prisma } = setup();
      prisma.lostItemReport.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.markPossibleMatch(validated)).resolves.toBe(false);
    });

    it('ignores a lost report id that is not a UUID, without asking the database', async () => {
      const { service, prisma } = setup();

      await expect(
        service.markPossibleMatch({ ...validated, lostReportId: 'lost-1' }),
      ).resolves.toBe(false);
      expect(prisma.lostItemReport.updateMany).not.toHaveBeenCalled();
    });
  });

  it('findOne throws NotFoundException when the report does not exist', async () => {
    const { service, prisma } = setup();
    prisma.lostItemReport.findUnique.mockResolvedValue(null);

    await expect(service.findOne(REPORT_ID)).rejects.toThrow(NotFoundException);
  });
});
