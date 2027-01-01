import { ConflictException, NotFoundException } from '@nestjs/common';
import type { AbuseBlocks } from '../abuse/abuse-blocks.js';
import type { AbuseLimits } from '../abuse/abuse-limits.js';
import type { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/session-token.js';
import type { OutboxService } from '../events/outbox.service.js';
import type {
  FoundItemForGuard,
  FoundItemsService,
} from '../found-items/found-items.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { LostItemsService } from '../lost-items/lost-items.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DeskConfirmationsService } from './desk-confirmations.service.js';
import type { CreateDeskConfirmationDto } from './dto/create-desk-confirmation.dto.js';
import type { LostReportResolver } from './lost-report-resolver.js';
import type { ValidatedSuggestions } from './validated-suggestions.js';

const guard: AuthUser = { id: 'guard-1', role: 'GUARD', name: 'Rosa Santos' };

const ITEM = '11111111-1111-4111-8111-111111111111';

const item = (
  status: FoundItemForGuard['status'] = 'IN_CUSTODY',
): FoundItemForGuard => ({
  id: ITEM,
  custodyCode: 'OBJ-K7Q4MZ',
  status,
  category: 'carregadores',
  description: 'Carregador branco',
  location: 'B201',
  foundAt: new Date('2026-12-01T10:30:00.000Z'),
  dropOffPoint: { id: 'bloco-b', name: 'Bloco B', openingHours: '9h–18h' },
  privateDetails: { contents: 'Três chaves' },
  version: 4,
  createdAt: new Date('2026-12-01T11:00:00.000Z'),
});

const approve: CreateDeskConfirmationDto = {
  foundItemId: ITEM,
  result: 'APPROVED',
  identityCheck: 'ISEP_CARD',
};

const reject: CreateDeskConfirmationDto = {
  foundItemId: ITEM,
  result: 'REJECTED',
  rejectionReason: 'Não soube dizer o que tinha dentro',
};

function setup() {
  const tx = {
    deskConfirmation: {
      // Devolve o que recebeu, como a base de dados, com o id e a data.
      create: vi.fn(({ data }) =>
        Promise.resolve({
          id: 'confirmation-1',
          createdAt: new Date('2026-12-04T10:00:00.000Z'),
          handedOverById: null,
          handedOverAt: null,
          updatedAt: new Date('2026-12-04T10:00:00.000Z'),
          ...data,
        }),
      ),
      // Para a entrega (US-24).
      findUnique: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: vi.fn(),
    },
  };
  const prisma = {
    $transaction: vi.fn((work: (client: typeof tx) => Promise<unknown>) =>
      work(tx),
    ),
    deskConfirmation: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
  const outbox = { add: vi.fn().mockResolvedValue(undefined) };
  const suggestions = {
    findByCaseCode: vi.fn().mockResolvedValue(null),
    closeOnHandover: vi.fn().mockResolvedValue(undefined),
  };
  const lostItems = {
    findOne: vi.fn(),
    reportsOfOwner: vi.fn().mockResolvedValue(null),
  };
  const blocks = { record: vi.fn() };
  const foundItems = {
    findForGuard: vi.fn().mockResolvedValue(item()),
    changeStatus: vi.fn().mockResolvedValue({ version: 5 }),
  };
  const lostReports = { resolve: vi.fn().mockResolvedValue(undefined) };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const service = new DeskConfirmationsService(
    prisma as unknown as PrismaService,
    outbox as unknown as OutboxService,
    suggestions as unknown as ValidatedSuggestions,
    lostItems as unknown as LostItemsService,
    foundItems as unknown as FoundItemsService,
    lostReports as unknown as LostReportResolver,
    { deskRejections: 3, deskLockHours: 24 } as AbuseLimits,
    blocks as unknown as AbuseBlocks,
    audit as unknown as AuditService,
  );
  return {
    service,
    audit,
    prisma,
    tx,
    outbox,
    suggestions,
    lostItems,
    foundItems,
    lostReports,
    blocks,
  };
}

/** Uma confirmação na base de dados, aprovada com aviso, como o `findUnique` a devolve. */
const approved = (fields: Record<string, unknown> = {}) => ({
  id: 'confirmation-1',
  foundItemId: ITEM,
  lostReportId: 'lost-1',
  suggestionId: 'sug-1',
  caseCode: 'K7Q-4MZ',
  withoutNotice: false,
  guardId: 'guard-0',
  status: 'APPROVED',
  rejectionReason: null,
  identityCheck: 'ID_DOCUMENT',
  handedOverById: null,
  handedOverAt: null,
  createdAt: new Date('2026-12-04T10:00:00.000Z'),
  updatedAt: new Date('2026-12-04T10:00:00.000Z'),
  ...fields,
});

/** O mesmo depois da entrega, como o `findUniqueOrThrow` a devolve. */
const handedOver = (fields: Record<string, unknown> = {}) =>
  approved({
    status: 'HANDED_OVER',
    handedOverById: guard.id,
    handedOverAt: new Date('2026-12-04T10:05:00.000Z'),
    ...fields,
  });

describe('DeskConfirmationsService', () => {
  it('approves: the item goes to «Em confirmação», checked against the version it read', async () => {
    const { service, tx, foundItems } = setup();

    const confirmation = await service.decide(approve, guard);

    expect(foundItems.changeStatus).toHaveBeenCalledWith(tx, ITEM, {
      from: ['IN_CUSTODY'],
      to: 'IN_CONFIRMATION',
      version: 4,
    });
    expect(confirmation).toMatchObject({
      foundItemId: ITEM,
      withoutNotice: true,
      status: 'APPROVED',
      identityCheck: 'ISEP_CARD',
      rejectionReason: null,
    });
    expect(tx.deskConfirmation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ guardId: guard.id }),
    });
  });

  it('rejects: keeps the reason and leaves the item in custody', async () => {
    const { service, foundItems } = setup();

    const confirmation = await service.decide(reject, guard);

    expect(foundItems.changeStatus).not.toHaveBeenCalled();
    expect(confirmation).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'Não soube dizer o que tinha dentro',
      identityCheck: null,
    });
  });

  describe('after several rejections (US-23)', () => {
    const rejectedAt = (...hoursAgo: number[]) =>
      hoursAgo.map((h) => ({
        createdAt: new Date(Date.now() - h * 3_600_000),
      }));
    const forPerson = { ...approve, lostReportId: 'lost-1' };

    it('refuses to decide again for the same person, whichever report it is', async () => {
      const { service, prisma, tx, lostItems, blocks } = setup();
      lostItems.reportsOfOwner.mockResolvedValue({
        ownerId: 'member-1',
        reportIds: ['lost-1', 'lost-2'],
      });
      prisma.deskConfirmation.findMany.mockResolvedValue(rejectedAt(1, 2, 3));

      await expect(service.decide(forPerson, guard)).rejects.toThrow(
        /^Esta pessoa tem 3 ou mais posses rejeitadas/,
      );
      expect(
        prisma.deskConfirmation.findMany.mock.calls[0][0].where,
      ).toMatchObject({
        lostReportId: { in: ['lost-1', 'lost-2'] },
        status: 'REJECTED',
      });
      expect(tx.deskConfirmation.create).not.toHaveBeenCalled();
      expect(blocks.record).toHaveBeenCalledExactlyOnceWith(
        'desk_rejections',
        guard,
        'member-1',
      );
    });

    it('still decides below the limit', async () => {
      const { service, prisma, lostItems } = setup();
      lostItems.reportsOfOwner.mockResolvedValue({
        ownerId: 'member-1',
        reportIds: ['lost-1'],
      });
      prisma.deskConfirmation.findMany.mockResolvedValue(rejectedAt(1, 2));

      await expect(service.decide(forPerson, guard)).resolves.toMatchObject({
        status: 'APPROVED',
      });
    });

    it('cannot tell who the person is without a report, so it does not block', async () => {
      const { service, lostItems } = setup();

      await service.decide(approve, guard);

      expect(lostItems.reportsOfOwner).not.toHaveBeenCalled();
    });
  });

  it('publishes ClaimDecided in the same transaction, with ids only', async () => {
    const { service, tx, outbox } = setup();

    await service.decide(reject, guard);

    expect(outbox.add).toHaveBeenCalledWith(tx, {
      type: 'ClaimDecided',
      eventId: expect.any(String),
      occurredAt: expect.any(String),
      deskConfirmationId: 'confirmation-1',
      foundItemId: ITEM,
      lostReportId: null,
      suggestionId: null,
      caseCode: null,
      withoutNotice: true,
      status: 'REJECTED',
    });
    const event = JSON.stringify(outbox.add.mock.calls[0][1]);
    expect(event).not.toContain('Não soube');
    expect(event).not.toContain(guard.id);
  });

  it('records the decision in the audit, in the same transaction (US-03)', async () => {
    const { service, tx, audit } = setup();

    await service.decide(approve, guard);
    await service.decide(reject, guard);

    expect(audit.record).toHaveBeenNthCalledWith(
      1,
      {
        action: 'CLAIM_APPROVED',
        actor: guard,
        foundItemId: ITEM,
        targetId: 'confirmation-1',
      },
      tx,
    );
    expect(audit.record).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ action: 'CLAIM_REJECTED' }),
      tx,
    );
  });

  it('decides on the case of the notice: its lost report, suggestion and code', async () => {
    const { service, suggestions } = setup();
    suggestions.findByCaseCode.mockResolvedValue({
      suggestionId: 'sug-1',
      caseCode: 'K7Q-4MZ',
      lostReportId: 'lost-1',
      foundItemId: ITEM,
    });

    const confirmation = await service.decide(
      { ...approve, foundItemId: undefined, caseCode: 'K7Q-4MZ' },
      guard,
    );

    expect(confirmation).toMatchObject({
      foundItemId: ITEM,
      lostReportId: 'lost-1',
      suggestionId: 'sug-1',
      caseCode: 'K7Q-4MZ',
      withoutNotice: false,
    });
  });

  it('answers 404 for a case code that does not exist', async () => {
    const { service, tx } = setup();

    await expect(
      service.decide(
        { ...approve, foundItemId: undefined, caseCode: 'NOPE-000' },
        guard,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.deskConfirmation.create).not.toHaveBeenCalled();
  });

  it('links the lost report without notice only if it exists', async () => {
    const { service, lostItems, tx } = setup();
    lostItems.findOne.mockRejectedValue(new NotFoundException());

    await expect(
      service.decide({ ...approve, lostReportId: 'lost-x' }, guard),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.deskConfirmation.create).not.toHaveBeenCalled();
  });

  it.each(['IN_CONFIRMATION', 'HANDED_OVER', 'DONATED'] as const)(
    'only decides on an item in custody: 409 when it is %s',
    async (status) => {
      const { service, foundItems, tx } = setup();
      foundItems.findForGuard.mockResolvedValue(item(status));

      await expect(service.decide(reject, guard)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(tx.deskConfirmation.create).not.toHaveBeenCalled();
    },
  );

  it('answers 409 when the item already has an approval (rule 13)', async () => {
    const { service, tx } = setup();
    tx.deskConfirmation.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.decide(approve, guard)).rejects.toThrow(
      new ConflictException('Este objeto já tem a posse aprovada'),
    );
  });

  describe('handOver (US-24)', () => {
    it('hands over an approved confirmation: who and when, and the item to «Entregue»', async () => {
      const { service, tx, foundItems } = setup();
      tx.deskConfirmation.findUnique.mockResolvedValue(approved());
      tx.deskConfirmation.findUniqueOrThrow.mockResolvedValue(handedOver());
      foundItems.findForGuard.mockResolvedValue(item('IN_CONFIRMATION'));

      const confirmation = await service.handOver('confirmation-1', guard);

      expect(tx.deskConfirmation.updateMany).toHaveBeenCalledWith({
        where: { id: 'confirmation-1', status: 'APPROVED' },
        data: {
          status: 'HANDED_OVER',
          handedOverById: guard.id,
          handedOverAt: expect.any(Date),
        },
      });
      expect(foundItems.changeStatus).toHaveBeenCalledWith(tx, ITEM, {
        from: ['IN_CONFIRMATION'],
        to: 'HANDED_OVER',
        version: 4,
      });
      expect(confirmation).toMatchObject({
        status: 'HANDED_OVER',
        caseCode: 'K7Q-4MZ',
        handedOverAt: new Date('2026-12-04T10:05:00.000Z'),
      });
    });

    it('records the handover in the audit, in the same transaction (US-03)', async () => {
      const { service, tx, audit } = setup();
      tx.deskConfirmation.findUnique.mockResolvedValue(approved());
      tx.deskConfirmation.findUniqueOrThrow.mockResolvedValue(handedOver());

      await service.handOver('confirmation-1', guard);

      expect(audit.record).toHaveBeenCalledWith(
        {
          action: 'ITEM_HANDED_OVER',
          actor: guard,
          foundItemId: ITEM,
          targetId: 'confirmation-1',
        },
        tx,
      );
    });

    it('closes the suggestions (F4) and resolves the lost report (F1) in the same transaction', async () => {
      const { service, tx, suggestions, lostReports } = setup();
      tx.deskConfirmation.findUnique.mockResolvedValue(approved());
      tx.deskConfirmation.findUniqueOrThrow.mockResolvedValue(handedOver());

      await service.handOver('confirmation-1', guard);

      expect(suggestions.closeOnHandover).toHaveBeenCalledWith(tx, {
        foundItemId: ITEM,
        suggestionId: 'sug-1',
      });
      expect(lostReports.resolve).toHaveBeenCalledWith(tx, 'lost-1');
    });

    it('without notice and without a lost report: closes all the suggestions of the item, resolves no report', async () => {
      const { service, tx, suggestions, lostReports } = setup();
      const withoutNotice = {
        lostReportId: null,
        suggestionId: null,
        caseCode: null,
        withoutNotice: true,
      };
      tx.deskConfirmation.findUnique.mockResolvedValue(approved(withoutNotice));
      tx.deskConfirmation.findUniqueOrThrow.mockResolvedValue(
        handedOver(withoutNotice),
      );

      await service.handOver('confirmation-1', guard);

      expect(suggestions.closeOnHandover).toHaveBeenCalledWith(tx, {
        foundItemId: ITEM,
        suggestionId: null,
      });
      expect(lostReports.resolve).not.toHaveBeenCalled();
    });

    it('publishes ClaimDecided with the handover, with ids only', async () => {
      const { service, tx, outbox } = setup();
      tx.deskConfirmation.findUnique.mockResolvedValue(approved());
      tx.deskConfirmation.findUniqueOrThrow.mockResolvedValue(handedOver());

      await service.handOver('confirmation-1', guard);

      expect(outbox.add).toHaveBeenCalledWith(tx, {
        type: 'ClaimDecided',
        eventId: expect.any(String),
        occurredAt: expect.any(String),
        deskConfirmationId: 'confirmation-1',
        foundItemId: ITEM,
        lostReportId: 'lost-1',
        suggestionId: 'sug-1',
        caseCode: 'K7Q-4MZ',
        withoutNotice: false,
        status: 'HANDED_OVER',
      });
    });

    it('answers 404 for a confirmation that does not exist', async () => {
      const { service, tx } = setup();
      tx.deskConfirmation.findUnique.mockResolvedValue(null);

      await expect(
        service.handOver('confirmation-9', guard),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(tx.deskConfirmation.updateMany).not.toHaveBeenCalled();
    });

    it('answers 409 when the confirmation is not approved anymore, and changes nothing else', async () => {
      const { service, tx, foundItems, outbox } = setup();
      tx.deskConfirmation.findUnique.mockResolvedValue(
        approved({ status: 'REJECTED' }),
      );
      tx.deskConfirmation.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.handOver('confirmation-1', guard),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(foundItems.changeStatus).not.toHaveBeenCalled();
      expect(outbox.add).not.toHaveBeenCalled();
    });

    it('lets the error of another slice through, so the transaction does not commit', async () => {
      const { service, tx, suggestions, outbox } = setup();
      tx.deskConfirmation.findUnique.mockResolvedValue(approved());
      suggestions.closeOnHandover.mockRejectedValue(new Error('F4 em baixo'));

      await expect(service.handOver('confirmation-1', guard)).rejects.toThrow(
        'F4 em baixo',
      );
      expect(outbox.add).not.toHaveBeenCalled();
    });
  });

  describe('approvalOf (US-24)', () => {
    it('gives the approval of the item that is waiting for the handover, or null', async () => {
      const { service, prisma } = setup();

      expect(await service.approvalOf(ITEM)).toBeNull();
      expect(prisma.deskConfirmation.findFirst).toHaveBeenCalledWith({
        where: { foundItemId: ITEM, status: 'APPROVED' },
      });

      prisma.deskConfirmation.findFirst.mockResolvedValue(approved());
      expect(await service.approvalOf(ITEM)).toEqual({
        id: 'confirmation-1',
        caseCode: 'K7Q-4MZ',
        withoutNotice: false,
        identityCheck: 'ID_DOCUMENT',
        createdAt: new Date('2026-12-04T10:00:00.000Z'),
      });
    });
  });
});
