import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationCenterService } from './notification-center.service.js';

const id = '00000000-0000-4000-8000-000000000000';

const serviceWith = (stored: { recipientId: string; readAt: Date | null } | null) => {
  const prisma = {
    notification: {
      findUnique: vi.fn().mockResolvedValue(stored),
      updateMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
  };
  return {
    prisma,
    service: new NotificationCenterService(prisma as unknown as PrismaService),
  };
};

describe('NotificationCenterService.open', () => {
  it('throws NotFoundException when the notification does not exist', async () => {
    const { service } = serviceWith(null);
    await expect(service.open('me', id)).rejects.toThrow(NotFoundException);
  });

  it("throws ForbiddenException for someone else's notification and does not mark it", async () => {
    const { service, prisma } = serviceWith({ recipientId: 'other', readAt: null });
    await expect(service.open('me', id)).rejects.toThrow(ForbiddenException);
    expect(prisma.notification.updateMany).not.toHaveBeenCalled();
  });
});
