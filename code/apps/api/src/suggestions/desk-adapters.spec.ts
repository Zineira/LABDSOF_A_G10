import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { SuggestionsForDesk } from './desk-adapters.js';

describe('SuggestionsForDesk', () => {
  const row = {
    id: 'suggestion-1',
    caseCode: 'CASO-K7Q4MZ',
    lostReportId: 'lost-1',
    foundItemId: 'found-1',
  };

  function withRow(found: typeof row | null) {
    const findFirst = vi.fn().mockResolvedValue(found);
    const desk = new SuggestionsForDesk({
      matchSuggestion: { findFirst },
    } as unknown as PrismaService);
    return { desk, findFirst };
  }

  function handover() {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findUnique = vi.fn().mockResolvedValue({ lostReportId: 'lost-1' });
    const tx = {
      matchSuggestion: { updateMany, findUnique },
    } as unknown as Prisma.TransactionClient;
    const desk = new SuggestionsForDesk({} as PrismaService);
    return { desk, tx, updateMany, findUnique };
  }

  it('finds the case by its code, also typed in lowercase and with spaces', async () => {
    const { desk, findFirst } = withRow(row);

    await expect(desk.findByCaseCode(' caso-k7q4mz ')).resolves.toEqual({
      suggestionId: 'suggestion-1',
      caseCode: 'CASO-K7Q4MZ',
      lostReportId: 'lost-1',
      foundItemId: 'found-1',
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          caseCode: 'CASO-K7Q4MZ',
          status: { in: ['VALIDATED', 'CONFIRMED'] },
        },
      }),
    );
  });

  it('answers null when no validated suggestion has that code', async () => {
    const { desk } = withRow(null);

    await expect(desk.findByCaseCode('CASO-AAAAAA')).resolves.toBeNull();
  });

  it('on the handover, confirms the case suggestion and makes the others of the item and of the lost report obsolete', async () => {
    const { desk, tx, updateMany, findUnique } = handover();

    await desk.closeOnHandover(tx, {
      foundItemId: 'found-1',
      suggestionId: 'suggestion-1',
    });

    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'suggestion-1' },
      select: { lostReportId: true },
    });
    expect(updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'suggestion-1', status: 'VALIDATED' },
      data: { status: 'CONFIRMED' },
    });
    expect(updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        status: { in: ['PROPOSED', 'VALIDATED'] },
        OR: [{ foundItemId: 'found-1' }, { lostReportId: 'lost-1' }],
        id: { not: 'suggestion-1' },
      },
      data: { status: 'OBSOLETE' },
    });
  });

  it('without notice, makes every open suggestion of the item obsolete', async () => {
    const { desk, tx, updateMany, findUnique } = handover();

    await desk.closeOnHandover(tx, {
      foundItemId: 'found-1',
      suggestionId: null,
    });

    expect(findUnique).not.toHaveBeenCalled();
    expect(updateMany).toHaveBeenCalledOnce();
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        foundItemId: 'found-1',
        status: { in: ['PROPOSED', 'VALIDATED'] },
      },
      data: { status: 'OBSOLETE' },
    });
  });
});
