import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/session-token.js';
import { createEvent } from '../events/event.js';
import { OutboxService } from '../events/outbox.service.js';
import { type FoundItemStatus, Prisma } from '../generated/prisma/client.js';
import { getCorrelationId } from '../logging/correlation.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ANONYMIZED } from '../privacy/anonymized.js';
import { generateCustodyCode } from './custody-code.js';
import { CreateFoundItemDto } from './dto/create-found-item.dto.js';
import type { ListFoundItemsDto } from './dto/list-found-items.dto.js';
import type { FoundItemRegistered } from './found-item-registered.js';

export type CreateFoundItem = {
  description: string;
  location?: string;
  timeDescription?: string;
  details?: string;
};

const ROW = {
  id: true,
  custodyCode: true,
  status: true,
  categoryId: true,
  description: true,
  location: true,
  foundAt: true,
  privateMarks: true,
  privateContents: true,
  privateSerialNumber: true,
  custodyPoint: { select: { id: true, name: true, openingHours: true } },
  version: true,
  createdAt: true,
} satisfies Prisma.FoundItemSelect;

type Row = Prisma.FoundItemGetPayload<{ select: typeof ROW }>;

/**
 * O que o vigilante vê de um objeto: tudo, incluindo os detalhes privados (FB-01).
 * Segue o esquema `FoundItem` do contrato da api.
 */
export type FoundItemForGuard = {
  id: string;
  custodyCode: string;
  status: FoundItemStatus;
  category: string;
  description: string;
  location: string | null;
  foundAt: Date;
  dropOffPoint: { id: string; name: string; openingHours: string };
  privateDetails: { marks?: string; contents?: string; serialNumber?: string };
  version: number;
  createdAt: Date;
};

function toView(row: Row): FoundItemForGuard {
  const privateDetails: FoundItemForGuard['privateDetails'] = {};
  if (row.privateMarks) privateDetails.marks = row.privateMarks;
  if (row.privateContents) privateDetails.contents = row.privateContents;
  if (row.privateSerialNumber)
    privateDetails.serialNumber = row.privateSerialNumber;
  return {
    id: row.id,
    custodyCode: row.custodyCode,
    status: row.status,
    category: row.categoryId,
    description: row.description,
    location: row.location,
    foundAt: row.foundAt,
    dropOffPoint: row.custodyPoint,
    privateDetails,
    version: row.version,
    createdAt: row.createdAt,
  };
}

const CODE_ATTEMPTS = 3;

/** Máximo de objetos numa página do inventário (US-26). */
export const INVENTORY_LIMIT = 100;

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Fim do dia em Lisboa, para o filtro "até" incluir o dia todo. */
function endOfDay(value: string): Date {
  if (!DAY_ONLY.test(value)) return new Date(value);
  const end = new Date(`${value}T23:59:59.999Z`);
  // Em Lisboa o dia acaba à meia-noite local: no horário de verão, uma hora antes em UTC.
  const lisbon = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Lisbon',
    timeZoneName: 'shortOffset',
  }).formatToParts(end);
  const offset = lisbon.find((part) => part.type === 'timeZoneName')?.value;
  const hours = Number(offset?.replace('GMT', '') || 0);
  return new Date(end.getTime() - hours * 3_600_000);
}

/** Início do dia em Lisboa. */
function startOfDay(value: string): Date {
  if (!DAY_ONLY.test(value)) return new Date(value);
  return new Date(endOfDay(value).getTime() - 86_400_000 + 1);
}

@Injectable()
export class FoundItemsService {
  private readonly logger = new Logger(FoundItemsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  /** Objeto comunicado pelo assistente (walking skeleton). Passa a FoundItem com a US-09. */
  create(data: CreateFoundItem) {
    return this.prisma.foundItemReport.create({ data });
  }

  /**
   * O vigilante regista um objeto que recebeu (US-08.1): grava-o em custódia, com o
   * código de custódia, e publica `FoundItemRegistered` na mesma transação (outbox).
   */
  async register(
    dto: CreateFoundItemDto,
    guard: AuthUser,
  ): Promise<FoundItemForGuard> {
    const foundAt = new Date(dto.foundAt);
    if (foundAt.getTime() > Date.now()) {
      throw new BadRequestException(
        'A data em que foi encontrado não pode ser no futuro',
      );
    }
    await this.requireReference(dto.category, dto.dropOffPointId);
    const handedInById = dto.handedInByEmail
      ? await this.userIdByEmail(dto.handedInByEmail)
      : undefined;

    for (let attempt = 1; ; attempt++) {
      try {
        const item = await this.prisma.$transaction(async (tx) => {
          const created = await tx.foundItem.create({
            data: {
              custodyCode: generateCustodyCode(),
              categoryId: dto.category,
              description: dto.description,
              location: dto.location,
              privateMarks: dto.privateDetails?.marks,
              privateContents: dto.privateDetails?.contents,
              privateSerialNumber: dto.privateDetails?.serialNumber,
              foundAt,
              custodyPointId: dto.dropOffPointId,
              registeredById: guard.id,
              handedInById,
            },
            select: ROW,
          });
          await this.outbox.add(
            tx,
            createEvent<FoundItemRegistered>({
              type: 'FoundItemRegistered',
              correlationId: getCorrelationId(),
              foundItemId: created.id,
              category: created.categoryId,
              description: created.description,
              foundLocation: created.location ?? undefined,
              foundAt: created.foundAt.toISOString(),
            }),
          );
          return toView(created);
        });
        // Só IDs no log: a descrição e os detalhes ficam fora (NFR-02).
        this.logger.log(
          `Objeto ${item.id} registado em ${item.dropOffPoint.id}`,
        );
        return item;
      } catch (error) {
        if (isCustodyCodeClash(error) && attempt < CODE_ATTEMPTS) continue;
        throw error;
      }
    }
  }

  /**
   * O inventário da portaria (US-26): os objetos que cumprem todos os filtros,
   * os encontrados mais recentemente primeiro, até `INVENTORY_LIMIT`.
   */
  async list(filters: ListFoundItemsDto): Promise<FoundItemForGuard[]> {
    const foundAt: Prisma.DateTimeFilter = {};
    if (filters.from) foundAt.gte = startOfDay(filters.from);
    if (filters.to) foundAt.lte = endOfDay(filters.to);

    const rows = await this.prisma.foundItem.findMany({
      where: {
        status: filters.status,
        categoryId: filters.category,
        custodyPointId: filters.dropOffPointId,
        location: filters.location
          ? { contains: filters.location, mode: 'insensitive' }
          : undefined,
        foundAt: filters.from || filters.to ? foundAt : undefined,
        custodyCode: filters.code
          ? { startsWith: filters.code.toUpperCase() }
          : undefined,
      },
      orderBy: [{ foundAt: 'desc' }, { createdAt: 'desc' }],
      take: INVENTORY_LIMIT,
      select: ROW,
    });
    return rows.map(toView);
  }

  /** Um objeto com os detalhes privados, para o vigilante (US-08.1, US-20). */
  async findForGuard(
    id: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<FoundItemForGuard> {
    const row = await tx.foundItem.findUnique({ where: { id }, select: ROW });
    if (!row) throw new NotFoundException(`Objeto ${id} não encontrado`);
    return toView(row);
  }

  /**
   * Muda o estado de um objeto, com controlo de concorrência otimista (regra 13).
   * Para a F3 (balcão): recebe a transação de quem chama, como o `outbox.add`.
   * Se o objeto não estiver num dos estados `from`, ou se a versão mudou entretanto
   * (outro pedido ao mesmo tempo), lança 409 e nada muda.
   *
   *   await foundItems.changeStatus(tx, item.id, {
   *     from: ['IN_CUSTODY'], to: 'IN_CONFIRMATION', version: item.version,
   *   });
   */
  async changeStatus(
    tx: Prisma.TransactionClient,
    id: string,
    change: { from: FoundItemStatus[]; to: FoundItemStatus; version?: number },
  ): Promise<{ version: number }> {
    const { count } = await tx.foundItem.updateMany({
      where: {
        id,
        status: { in: change.from },
        ...(change.version === undefined ? {} : { version: change.version }),
      },
      data: { status: change.to, version: { increment: 1 } },
    });
    if (count === 0) {
      const current = await tx.foundItem.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!current) throw new NotFoundException(`Objeto ${id} não encontrado`);
      throw new ConflictException(
        `O objeto está em ${current.status} ou foi alterado por outro pedido`,
      );
    }
    const { version } = await tx.foundItem.findUniqueOrThrow({
      where: { id },
      select: { version: true },
    });
    return { version };
  }

  /** Quantos objetos este membro entregou e ficaram ligados a ele (US-04). */
  countHandedInBy(userId: string): Promise<number> {
    return this.prisma.foundItem.count({ where: { handedInById: userId } });
  }

  /**
   * Os objetos que este membro entregou deixam de estar ligados a ele (US-04). Em SQL para
   * não mexer no `updated_at`: é dele que se conta o prazo de retenção (US-25).
   */
  async forgetHandedInBy(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    await tx.$executeRaw`
      UPDATE cases.found_items SET handed_in_by_id = NULL
      WHERE handed_in_by_id = ${userId}::uuid`;
  }

  /**
   * Os objetos em custódia registados antes de `before` (US-25), exceto os de `except`,
   * em que o dono já foi avisado.
   */
  unclaimedSince(
    before: Date,
    except: string[],
  ): Promise<{ id: string; version: number; categoryId: string }[]> {
    return this.prisma.foundItem.findMany({
      where: {
        status: 'IN_CUSTODY',
        createdAt: { lt: before },
        id: { notIn: except },
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, version: true, categoryId: true },
    });
  }

  /**
   * Fim do prazo de um objeto que ninguém reclamou (US-25, regra 15): fica para doação ou
   * descarte e perde os detalhes privados, que só serviam para confirmar a posse. Lança
   * 409 se o objeto mudou entretanto.
   */
  async dispose(
    tx: Prisma.TransactionClient,
    item: { id: string; version: number },
    to: 'DONATED' | 'DISCARDED',
  ): Promise<void> {
    await this.changeStatus(tx, item.id, {
      from: ['IN_CUSTODY'],
      to,
      version: item.version,
    });
    await tx.foundItem.update({
      where: { id: item.id },
      data: {
        privateMarks: null,
        privateContents: null,
        privateSerialNumber: null,
      },
    });
  }

  /**
   * Anonimiza os objetos que saíram da custódia antes de `before` (US-25): saem os textos,
   * os detalhes privados e quem o entregou. Ficam a categoria, o estado e as datas, para
   * as estatísticas. Devolve os IDs.
   */
  async anonymizeClosed(
    tx: Prisma.TransactionClient,
    before: Date,
  ): Promise<string[]> {
    const rows = await tx.foundItem.updateManyAndReturn({
      where: {
        status: { in: ['HANDED_OVER', 'DONATED', 'DISCARDED'] },
        updatedAt: { lt: before },
        description: { not: ANONYMIZED },
      },
      data: {
        description: ANONYMIZED,
        location: null,
        privateMarks: null,
        privateContents: null,
        privateSerialNumber: null,
        handedInById: null,
      },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  private async requireReference(categoryId: string, custodyPointId: string) {
    const [category, point] = await Promise.all([
      this.prisma.category.findUnique({ where: { id: categoryId } }),
      this.prisma.dropOffPoint.findUnique({ where: { id: custodyPointId } }),
    ]);
    if (!category)
      throw new BadRequestException(`Categoria ${categoryId} não existe`);
    if (!point)
      throw new BadRequestException(
        `Local de custódia ${custodyPointId} não existe`,
      );
  }

  private async userIdByEmail(email: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true },
    });
    if (!user)
      throw new BadRequestException('Não há nenhum utilizador com esse email');
    return user.id;
  }
}

function isCustodyCodeClash(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002' &&
    JSON.stringify(error.meta ?? {}).includes('custody_code')
  );
}
