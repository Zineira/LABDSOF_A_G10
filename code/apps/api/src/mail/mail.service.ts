import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

export type Mail = { to: string; subject: string; text: string };

/**
 * Falha no envio, só com os códigos do nodemailer e do SMTP. A mensagem original
 * pode trazer o endereço do destinatário ("550 <pessoa@...>: rejected"), e o erro
 * vai para os logs e para a dead-letter queue (T-13, NFR-02).
 */
export class MailError extends Error {
  override readonly name = 'MailError';

  constructor(
    readonly code: string | undefined,
    readonly responseCode: number | undefined,
  ) {
    super(
      `O envio do email falhou (${code ?? 'sem código'}${responseCode ? `, SMTP ${responseCode}` : ''})`,
    );
  }
}

/**
 * Envia emails por SMTP (`SMTP_URL`). Em desenvolvimento e na demo, o SMTP é o
 * Mailpit do docker compose, que guarda os emails sem os entregar (EN-15).
 *
 * Se o SMTP falhar, `send` lança um `MailError`. Os avisos são enviados dentro de um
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
    try {
      await this.transport.sendMail({ from: this.from, ...mail });
    } catch (error) {
      const { code, responseCode } = error as {
        code?: string;
        responseCode?: number;
      };
      throw new MailError(code, responseCode);
    }
  }

  onModuleDestroy() {
    this.transport.close();
  }
}
