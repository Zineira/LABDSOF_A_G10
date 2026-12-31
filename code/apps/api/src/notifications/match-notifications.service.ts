import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventSubscriber } from '../events/event-bus.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { matchNotice } from './match-notice.js';
import { Recipients } from './recipients.js';
import type { SuggestionValidated } from './suggestion-validated.js';

export const MATCH_FOUND = 'MATCH_FOUND';

/** A chave do aviso de uma sugestão: um só por sugestão, mesmo que o evento se repita. */
export const matchDedupKey = (suggestionId: string) =>
  `${MATCH_FOUND}:${suggestionId}`;

/**
 * Avisa por email quem perdeu um objeto, depois de o vigilante validar a sugestão (US-17).
 *
 * - Só reage ao `SuggestionValidated`, nunca ao `MatchSuggested`.
 * - Se o email falhar, lança o erro: o evento volta a ser entregue depois de 5 s, 30 s
 *   e 2 min e, no fim, vai para a dead-letter queue `api.notifications.dlq` (EN-04).
 * - Respeita a preferência de quem perdeu (US-19): com o email desligado, o aviso fica
 *   só na aplicação (`APP_ONLY`). O aviso na aplicação é sempre gravado.
 * - Não envia o mesmo aviso duas vezes: o evento repetido é ignorado pelo bus e, além
 *   disso, há um aviso por sugestão (`dedupKey`), mesmo que a F4 publique dois eventos
 *   para a mesma validação, ou que o mesmo evento chegue duas vezes em paralelo. Fica
 *   uma janela: se a api cair entre enviar o email e marcá-lo como enviado, a nova
 *   tentativa envia-o outra vez. O SMTP não permite fechá-la.
 */
@Injectable()
export class MatchNotificationsService implements OnModuleInit {
  private readonly logger = new Logger(MatchNotificationsService.name);
  private readonly appUrl: string;

  constructor(
    private readonly events: EventSubscriber,
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly recipients: Recipients,
    config: ConfigService,
  ) {
    this.appUrl = config.get<string>('APP_URL', 'http://localhost:3000');
  }

  onModuleInit() {
    this.events.subscribe<SuggestionValidated>(
      'SuggestionValidated',
      'notifications',
      (event) => this.notify(event),
    );
  }

  async notify(event: SuggestionValidated): Promise<void> {
    const recipient = await this.recipients.ofLostReport(event.lostReportId);
    if (!recipient) {
      this.logger.warn(
        `Sugestão ${event.suggestionId}: a perda não tem dono, ninguém a avisar`,
      );
      return;
    }

    const dedupKey = matchDedupKey(event.suggestionId);
    await this.prisma.notification.createMany({
      data: [
        {
          recipientId: recipient.userId,
          type: MATCH_FOUND,
          dedupKey,
          ...matchNotice(event, this.appUrl, recipient.lostItem),
        },
      ],
      skipDuplicates: true,
    });
    await this.prisma.notification.update({
      where: { dedupKey },
      data: { attempts: { increment: 1 } },
    });

    // O mesmo evento pode chegar duas vezes ao mesmo tempo (o bus entrega várias
    // mensagens em paralelo). A linha fica bloqueada até ao fim do envio: a outra
    // entrega espera e depois vê-a enviada. Se o email falhar, nada fica gravado.
    await this.prisma.$transaction(
      async (tx) => {
        const [notification] = await tx.$queryRaw<
          { id: string; status: string; subject: string; body: string }[]
        >`SELECT id, status, subject, body FROM cases.notifications WHERE dedup_key = ${dedupKey} FOR UPDATE`;
        if (notification.status !== 'PENDING') return;

        // Lida a cada tentativa: se a pessoa desligar o email entre duas tentativas, a
        // seguinte já não o envia.
        if (!(await this.wantsEmail(tx, recipient.userId))) {
          await tx.notification.update({
            where: { id: notification.id },
            data: { status: 'APP_ONLY' },
          });
          this.logger.log(
            `Aviso ${notification.id} só na aplicação (sugestão ${event.suggestionId})`,
          );
          return;
        }

        await this.mail.send({
          to: recipient.email,
          subject: notification.subject,
          text: notification.body,
        });
        await tx.notification.update({
          where: { id: notification.id },
          data: { status: 'SENT', sentAt: new Date() },
        });
        this.logger.log(
          `Aviso ${notification.id} enviado (sugestão ${event.suggestionId})`,
        );
      },
      // Mais do que os timeouts do SMTP (MailService), para o erro ser o do email.
      { timeout: 30_000 },
    );
  }

  /** A preferência guardada com o utilizador. Sem utilizador, envia, como por defeito. */
  private async wantsEmail(
    tx: Pick<PrismaService, '$queryRaw'>,
    userId: string,
  ): Promise<boolean> {
    // Compara como texto: até a perda ter dono (US-01), o id pode não ser um UUID.
    // Assim o Postgres não usa a chave primária e percorre a tabela toda.
    // TODO(#31): com a US-01, o userId passa a ser sempre UUID; trocar por
    // `id = ${userId}::uuid`.
    const [user] = await tx.$queryRaw<{ email_notifications: boolean }[]>`
      SELECT email_notifications FROM cases.users WHERE id::text = ${userId}`;
    return user?.email_notifications ?? true;
  }
}
