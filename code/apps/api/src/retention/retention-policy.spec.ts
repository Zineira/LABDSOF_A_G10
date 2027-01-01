import type { ConfigService } from '@nestjs/config';
import { daysBefore, RetentionPolicy } from './retention-policy.js';

const policyWith = (values: Record<string, string> = {}) =>
  new RetentionPolicy({
    get: (name: string) => values[name],
  } as unknown as ConfigService);

describe('RetentionPolicy', () => {
  it('uses the defaults when the variables are missing or empty', () => {
    expect(policyWith({ RETENTION_CLOSED_CASE_DAYS: '' })).toMatchObject({
      unclaimedItemDays: 180,
      noticeGraceDays: 30,
      openReportDays: 180,
      closedCaseDays: 90,
      intervalMs: 6 * 3_600_000,
    });
  });

  it.each(['noventa', '-1', '1.5'])(
    'refuses to start with a period of "%s", instead of deleting data by mistake',
    (value) => {
      expect(() => policyWith({ RETENTION_CLOSED_CASE_DAYS: value })).toThrow(
        'RETENTION_CLOSED_CASE_DAYS',
      );
    },
  );

  it('sends keys and cards to be discarded, and the rest to be donated', () => {
    const policy = policyWith();

    expect(policy.destinationOf('cartoes')).toBe('DISCARDED');
    expect(policy.destinationOf('chaves')).toBe('DISCARDED');
    expect(policy.destinationOf('roupa')).toBe('DONATED');
  });

  it('reads the categories to discard from the environment', () => {
    const policy = policyWith({
      RETENTION_DISCARD_CATEGORIES: ' roupa, outros ',
    });

    expect(policy.destinationOf('roupa')).toBe('DISCARDED');
    expect(policy.destinationOf('chaves')).toBe('DONATED');
  });
});

it('daysBefore counts whole days back', () => {
  expect(daysBefore(new Date('2026-12-27T10:00:00.000Z'), 90)).toEqual(
    new Date('2026-09-28T10:00:00.000Z'),
  );
});
