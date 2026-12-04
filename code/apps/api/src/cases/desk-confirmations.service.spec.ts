import { ConflictException, NotFoundException } from '@nestjs/common';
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
    },
  };
  const prisma = {
    $transaction: vi.fn((work: (client: typeof tx) => Promise<unknown>) =>
      work(tx),
    ),
  };
  const outbox = { add: vi.fn().mockResolvedValue(undefined) };
  const suggestions = { findByCaseCode: vi.fn().mockResolvedValue(null) };
  const lostItems = { findOne: vi.fn() };
  const foundItems = {
    findForGuard: vi.fn().mockResolvedValue(item()),
    changeStatus: vi.fn().mockResolvedValue({ version: 5 }),
  };
  const service = new DeskConfirmationsService(
    prisma as unknown as PrismaService,
    outbox as unknown as OutboxService,
    suggestions as unknown as ValidatedSuggestions,
    lostItems as unknown as LostItemsService,
    foundItems as unknown as FoundItemsService,
  );
  return { service, tx, outbox, suggestions, lostItems, foundItems };
}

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
});
