import type { LostItemsService } from './lost-items.service.js';
import { OwnerRecipients } from './owner-recipients.js';

describe('OwnerRecipients', () => {
  it('notifies the owner of the lost report, by email, with its description', async () => {
    const lostItems = {
      ownerOf: vi.fn().mockResolvedValue({
        id: 'user-1',
        name: 'Marta Silva',
        email: 'membro@lostfound.local',
      }),
      findOne: vi.fn().mockResolvedValue({ description: 'Garrafa azul' }),
    };
    const recipients = new OwnerRecipients(
      lostItems as unknown as LostItemsService,
    );

    await expect(recipients.ofLostReport('lost-1')).resolves.toEqual({
      userId: 'user-1',
      email: 'membro@lostfound.local',
      lostItem: 'Garrafa azul',
    });
    expect(lostItems.findOne).toHaveBeenCalledWith('lost-1');
  });

  it('notifies no one when the report has no owner', async () => {
    const recipients = new OwnerRecipients({
      ownerOf: vi.fn().mockResolvedValue(null),
    } as unknown as LostItemsService);

    await expect(recipients.ofLostReport('lost-1')).resolves.toBeNull();
  });
});
