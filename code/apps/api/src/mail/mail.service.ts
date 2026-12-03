import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

export type Mail = { to: string; subject: string; text: string };

/**
 * Envia emails por SMTP (`SMTP_URL`). Em desenvolvimento e na demo, o SMTP é o
 * Mailpit do docker compose, que guarda os emails sem os entregar (EN-15).
 *
 * Se o SMTP falhar, `send` lança o erro. Os avisos são enviados dentro de um
 * consumidor de eventos (EN-04): o erro faz o evento ser repetido e, no fim,
 * ir para a dead-letter queue, por isso nenhum aviso se perde.
 */
@Injectable()
export class MailService implements OnModuleDestroy {
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: ConfigService) {
    const url = config.get<string>('SMTP_URL');
    // Em produção não há Mailpit em localhost: sem SMTP_URL os avisos perdiam-se.
    if (!url && config.get('NODE_ENV') === 'production')
      throw new Error('SMTP_URL é obrigatória em produção');
    this.transport = createTransport({
      url: url ?? 'smtp://localhost:1025',
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });
    this.from = config.get<string>(
      'MAIL_FROM',
      'Perdidos e Achados <nao-responder@lostfound.local>',
    );
  }

  async send(mail: Mail): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...mail });
  }

  onModuleDestroy() {
    this.transport.close();
  }
}
