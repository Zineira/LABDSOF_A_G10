import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { LostItemsService } from './lost-items.service.js';

describe('LostItemsService', () => {
  it('throws NotFoundException when the report does not exist', async () => {
    const prisma = {
      lostItemReport: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new LostItemsService(prisma);

    await expect(
      service.findOne('00000000-0000-4000-8000-000000000000'),
    ).rejects.toThrow(NotFoundException);
  });
});
