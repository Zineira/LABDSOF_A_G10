import type { Prisma } from '../generated/prisma/client.js';
import { OwnerNames, ResolveOnHandover } from './desk-adapters.js';
import type { LostItemsService } from './lost-items.service.js';

describe('OwnerNames', () => {
  it('shows the guard only the name of the owner', async () => {
    const names = new OwnerNames({
      ownerOf: vi.fn().mockResolvedValue({
        id: 'user-1',
        name: 'Marta Silva',
        email: 'membro@lostfound.local',
      }),
    } as unknown as LostItemsService);

    await expect(names.ofLostReport('lost-1')).resolves.toEqual({
      name: 'Marta Silva',
    });
  });

  it('has no name when the report has no owner', async () => {
    const names = new OwnerNames({
      ownerOf: vi.fn().mockResolvedValue(null),
    } as unknown as LostItemsService);

    await expect(names.ofLostReport('lost-1')).resolves.toBeNull();
  });
});

describe('ResolveOnHandover', () => {
  it('resolves an open report or one with a possible match, in the handover transaction', async () => {
    const tx = {
      lostItemReport: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    };

    await new ResolveOnHandover().resolve(
      tx as unknown as Prisma.TransactionClient,
      'lost-1',
    );

    expect(tx.lostItemReport.updateMany).toHaveBeenCalledWith({
      where: { id: 'lost-1', status: { in: ['OPEN', 'POSSIBLE_MATCH'] } },
      data: { status: 'RESOLVED' },
    });
  });
});
