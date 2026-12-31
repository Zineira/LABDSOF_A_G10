import { ConflictException } from '@nestjs/common';
import type { FoundItemsService } from '../found-items/found-items.service.js';
import type { LostItemsService } from '../lost-items/lost-items.service.js';
import type { NotificationCenterService } from '../notifications/notification-center.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { SuggestionsForDesk } from '../suggestions/desk-adapters.js';
import type { RetentionPolicy } from './retention-policy.js';
import { RetentionService } from './retention.service.js';

const NOW = new Date('2026-12-27T10:00:00.000Z');

/** Os serviços das outras fatias são falsos; o SQL testa-se no retention.e2e-spec.ts. */
function setup(policy: Partial<RetentionPolicy> = {}) {
  const tx = {
    deskConfirmation: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
  };
  const prisma = {
    $transaction: vi.fn((work: (t: typeof tx) => Promise<unknown>) => work(tx)),
  };
  const foundItems = {
    unclaimedSince: vi.fn().mockResolvedValue([]),
    dispose: vi.fn().mockResolvedValue(undefined),
    anonymizeClosed: vi.fn().mockResolvedValue([]),
  };
  const lostItems = {
    reopenCases: vi.fn().mockResolvedValue(undefined),
    expireOpen: vi.fn().mockResolvedValue([]),
    anonymizeClosed: vi.fn().mockResolvedValue([]),
  };
  const suggestions = {
    itemsNoticedSince: vi.fn().mockResolvedValue([]),
    reportsWaiting: vi.fn().mockResolvedValue(['com-objeto']),
    closeForItem: vi.fn().mockResolvedValue([]),
    closeForReports: vi.fn().mockResolvedValue(undefined),
    anonymize: vi.fn().mockResolvedValue([]),
  };
  const notifications = {
    forgetSuggestions: vi.fn().mockResolvedValue(undefined),
  };
  const service = new RetentionService(
    prisma as unknown as PrismaService,
    {
      unclaimedItemDays: 180,
      noticeGraceDays: 30,
      openReportDays: 180,
      closedCaseDays: 90,
      intervalMs: 0,
      destinationOf: (id: string) =>
        id === 'chaves' ? 'DISCARDED' : 'DONATED',
      ...policy,
    } as RetentionPolicy,
    foundItems as unknown as FoundItemsService,
    lostItems as unknown as LostItemsService,
    suggestions as unknown as SuggestionsForDesk,
    notifications as unknown as NotificationCenterService,
  );
  return { service, tx, foundItems, lostItems, suggestions, notifications };
}

const item = (id: string, categoryId = 'roupa') => ({
  id,
  version: 0,
  categoryId,
});

describe('RetentionService', () => {
  it('uses each period to find what to handle', async () => {
    const { service, tx, foundItems, lostItems, suggestions } = setup();

    await service.run(NOW);

    expect(suggestions.itemsNoticedSince).toHaveBeenCalledWith(
      new Date('2026-11-27T10:00:00.000Z'),
    );
    expect(foundItems.unclaimedSince).toHaveBeenCalledWith(
      new Date('2026-06-30T10:00:00.000Z'),
      [],
    );
    expect(lostItems.expireOpen).toHaveBeenCalledWith(
      tx,
      new Date('2026-06-30T10:00:00.000Z'),
      ['com-objeto'],
    );
    expect(lostItems.anonymizeClosed).toHaveBeenCalledWith(
      tx,
      new Date('2026-09-28T10:00:00.000Z'),
    );
  });

  it('gives each unclaimed item its destination and reopens the reports it was matched to', async () => {
    const { service, tx, foundItems, lostItems, suggestions } = setup();
    foundItems.unclaimedSince.mockResolvedValue([
      item('casaco'),
      item('chave', 'chaves'),
    ]);
    suggestions.closeForItem.mockResolvedValueOnce(['K7Q-4MZ']);

    const result = await service.run(NOW);

    expect(foundItems.dispose).toHaveBeenCalledWith(
      tx,
      item('casaco'),
      'DONATED',
    );
    expect(foundItems.dispose).toHaveBeenCalledWith(
      tx,
      item('chave', 'chaves'),
      'DISCARDED',
    );
    expect(lostItems.reopenCases).toHaveBeenCalledWith(tx, ['K7Q-4MZ']);
    expect(result).toMatchObject({ donated: 1, discarded: 1 });
  });

  it('leaves alone an item the guard changed meanwhile, and goes on with the others', async () => {
    const { service, foundItems, suggestions } = setup();
    foundItems.unclaimedSince.mockResolvedValue([item('a'), item('b')]);
    foundItems.dispose.mockRejectedValueOnce(new ConflictException());

    await expect(service.run(NOW)).resolves.toMatchObject({ donated: 1 });
    expect(suggestions.closeForItem).toHaveBeenCalledTimes(1);
  });

  it('deletes the notices of the cases it anonymizes', async () => {
    const { service, tx, foundItems, lostItems, suggestions, notifications } =
      setup();
    lostItems.anonymizeClosed.mockResolvedValue(['lost-1']);
    foundItems.anonymizeClosed.mockResolvedValue(['found-1']);
    suggestions.anonymize.mockResolvedValue(['sug-1']);

    await service.run(NOW);

    expect(suggestions.anonymize).toHaveBeenCalledWith(tx, {
      reportIds: ['lost-1'],
      itemIds: ['found-1'],
    });
    expect(notifications.forgetSuggestions).toHaveBeenCalledWith(tx, ['sug-1']);
  });

  it('does nothing with every period at 0', async () => {
    const { service, tx, foundItems, lostItems } = setup({
      unclaimedItemDays: 0,
      openReportDays: 0,
      closedCaseDays: 0,
    });

    await service.run(NOW);

    expect(foundItems.unclaimedSince).not.toHaveBeenCalled();
    expect(lostItems.expireOpen).not.toHaveBeenCalled();
    expect(lostItems.anonymizeClosed).not.toHaveBeenCalled();
    expect(tx.deskConfirmation.updateMany).not.toHaveBeenCalled();
  });

  it('runs when the api starts and at each interval, and survives a failure', async () => {
    vi.useFakeTimers();
    try {
      const { service, lostItems } = setup({ intervalMs: 1000 });
      lostItems.expireOpen.mockRejectedValueOnce(
        new Error('base de dados em baixo'),
      );

      service.onApplicationBootstrap();
      await vi.advanceTimersByTimeAsync(0);
      expect(lostItems.anonymizeClosed).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1000);
      expect(lostItems.anonymizeClosed).toHaveBeenCalledTimes(1);

      service.onModuleDestroy();
      await vi.advanceTimersByTimeAsync(5000);
      expect(lostItems.anonymizeClosed).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
