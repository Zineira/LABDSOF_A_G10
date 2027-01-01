import { Injectable, Logger } from '@nestjs/common';
import type { AuthUser } from '../auth/session-token.js';
import { type AuditAction, Prisma } from '../generated/prisma/client.js';
import { getCorrelationId } from '../logging/correlation.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Uma ação sensível a registar (US-03). Só IDs: nunca dados pessoais (NFR-02). */
export type AuditRecord = {
  action: AuditAction;
  /** Quem fez a ação. Sem sessão (um bloqueio por IP, US-23), fica em branco. */
  actor?: Pick<AuthUser, 'id' | 'role'>;
  foundItemId?: string | null;
  /** Outro registo tocado, por exemplo a confirmação do balcão. */
  targetId?: string | null;
  /** Um valor de uma lista fechada, por exemplo o limite que bloqueou (US-23). */
  detail?: string;
};

/** Uma linha da auditoria, como o administrador a vê (GET /audit-log). */
export type AuditEntryView = {
  id: string;
  action: AuditAction;
  actor: { id: string; role: string; name: string | null } | null;
  foundItemId: string | null;
  targetId: string | null;
  detail: string | null;
  correlationId: string | null;
  createdAt: Date;
};

export type AuditFilters = {
  action?: AuditAction;
  actorId?: string;
  foundItemId?: string;
  from?: Date;
  to?: Date;
};

/** As linhas mais recentes que a consulta devolve de uma vez. */
export const AUDIT_PAGE = 200;

/**
 * Auditoria das ações sensíveis (US-03): quem viu os detalhes privados, quem decidiu
 * a posse e quem entregou um objeto. A tabela só aceita linhas novas (trigger na
 * migração), por isso ninguém consegue apagar ou mudar o histórico.
 *
 * Quem decide algo numa transação passa o `tx`: a linha fica gravada com a decisão,
 * ou nenhuma das duas. Quem só lê dados chama sem `tx`, depois de a leitura correr bem.
 *
 *   await audit.record({ action: 'CLAIM_APPROVED', actor: guard, foundItemId }, tx);
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(
    entry: AuditRecord,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await tx.auditEntry.create({
      data: {
        action: entry.action,
        actorId: entry.actor?.id ?? null,
        actorRole: entry.actor?.role ?? null,
        foundItemId: entry.foundItemId ?? null,
        targetId: entry.targetId ?? null,
        detail: entry.detail ?? null,
        correlationId: getCorrelationId() ?? null,
      },
    });
  }

  /**
   * Como `record`, mas uma falha não estraga o pedido: serve para as leituras, em que a
   * pessoa já recebeu os dados. A falha fica no log, para se ver no dashboard.
   */
  async recordRead(entry: AuditRecord): Promise<void> {
    try {
      await this.record(entry);
    } catch (error) {
      this.logger.error(
        `Não foi possível registar ${entry.action} na auditoria: ${(error as Error).message}`,
      );
    }
  }

  /** O histórico para o administrador, os mais recentes primeiro. */
  async list(filters: AuditFilters): Promise<AuditEntryView[]> {
    const createdAt: Prisma.DateTimeFilter = {};
    if (filters.from) createdAt.gte = filters.from;
    if (filters.to) createdAt.lte = filters.to;

    const rows = await this.prisma.auditEntry.findMany({
      where: {
        action: filters.action,
        actorId: filters.actorId,
        foundItemId: filters.foundItemId,
        createdAt: filters.from || filters.to ? createdAt : undefined,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: AUDIT_PAGE,
    });

    // Sem chave estrangeira para os utilizadores: o nome vem de uma consulta à parte.
    const actorIds = [
      ...new Set(rows.flatMap((row) => (row.actorId ? [row.actorId] : []))),
    ];
    const users = await this.prisma.user.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, name: true },
    });
    const names = new Map(users.map((user) => [user.id, user.name]));

    return rows.map((row) => ({
      id: row.id,
      action: row.action,
      actor: row.actorId
        ? {
            id: row.actorId,
            role: row.actorRole ?? 'MEMBER',
            name: names.get(row.actorId) ?? null,
          }
        : null,
      foundItemId: row.foundItemId,
      targetId: row.targetId,
      detail: row.detail,
      correlationId: row.correlationId,
      createdAt: row.createdAt,
    }));
  }
}
