import { ConfigService } from '@nestjs/config';
import { AbuseLimits } from './abuse-limits.js';

const limitsWith = (values: Record<string, string>) =>
  new AbuseLimits({
    get: (name: string) => values[name],
  } as unknown as ConfigService);

describe('AbuseLimits', () => {
  it('uses the defaults when the variables are missing or empty', () => {
    // O docker compose passa as variáveis vazias quando não estão no .env.
    expect(limitsWith({ LIMIT_CHAT_PER_MINUTE: '' })).toMatchObject({
      ipPerMinute: 300,
      chatPerMinute: 10,
      chatPerDay: 100,
      chatConcurrent: 2,
      openLostReports: 10,
      deskRejections: 3,
      deskLockHours: 24,
    });
  });

  it('reads a value from the environment, and 0 stays 0', () => {
    const limits = limitsWith({
      LIMIT_IP_PER_MINUTE: '50',
      LIMIT_OPEN_LOST_REPORTS: '0',
    });

    expect(limits.ipPerMinute).toBe(50);
    expect(limits.openLostReports).toBe(0);
  });

  it.each(['dez', '-1', '1.5'])('refuses to start with "%s"', (value) => {
    expect(() => limitsWith({ LIMIT_CHAT_PER_DAY: value })).toThrow(
      'LIMIT_CHAT_PER_DAY',
    );
  });
});
