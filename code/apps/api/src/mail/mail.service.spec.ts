import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service.js';

describe('MailService', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('requires SMTP_URL in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SMTP_URL', undefined);

    expect(() => new MailService(new ConfigService())).toThrow(/SMTP_URL/);
  });

  it('falls back to the local Mailpit outside production', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('SMTP_URL', undefined);

    const mail = new MailService(new ConfigService());
    mail.onModuleDestroy();
  });
});
