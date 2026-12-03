import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type Recipient = { userId: string; email: string };

/** Quem registou uma perda e para onde se envia o aviso. */
export abstract class Recipients {
  /** `null` se a perda não tiver dono (por exemplo, registada sem conta). */
  abstract ofLostReport(lostReportId: string): Promise<Recipient | null>;
}

/**
 * Provisório, até a perda ter dono (US-01 e F1): todos os avisos vão para o mesmo
 * endereço sintético, que só existe no simulador de email (EN-15).
 * Muda-se com NOTIFICATIONS_TEST_RECIPIENT.
 */
@Injectable()
export class TestRecipients implements Recipients {
  private readonly email: string;

  constructor(config: ConfigService) {
    this.email = config.get<string>(
      'NOTIFICATIONS_TEST_RECIPIENT',
      'membro@lostfound.local',
    );
  }

  ofLostReport(): Promise<Recipient | null> {
    return Promise.resolve({ userId: 'test-member', email: this.email });
  }
}
