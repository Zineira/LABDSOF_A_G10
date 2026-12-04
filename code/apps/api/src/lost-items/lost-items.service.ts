import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/session-token.js';
import { createEvent } from '../events/event.js';
import { OutboxService } from '../events/outbox.service.js';
import type { LostReportStatus, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { redactPersonalData } from '../privacy/personal-data.js';
import { CreateLostItemDto } from './dto/create-lost-item.dto.js';
import type { LostItemReported } from './lost-item-reported.js';

/** O que o assistente recolhe, em texto (walking skeleton). Muda com a US-05. */
export type ChatLostItem = {
  description: string;
  location?: string;
  timeDescription?: string;
  details?: string;
};

const ROW = {
  id: true,
  status: true,
  description: true,
  locations: true,
  approximateLocation: true,
  lostFrom: true,
  lostTo: true,
  location: true,
  timeDescription: true,
  details: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.LostItemReportSelect;

type Row = Prisma.LostItemReportGetPayload<{ select: typeof ROW }>;

/** Um registo de perda, como o dono o vê. Segue o esquema `LostItemReport` do contrato. */
export type LostItemView = {
  id: string;
  status: LostReportStatus;
  description: string;
  locations: string[];
  approximateLocation: boolean;
  lostBetween: { from: Date; to: Date } | null;
  location: string | null;
  timeDescription: string | null;
  details: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function toView(row: Row): LostItemView {
  return {
    id: row.id,
    status: row.status,
    description: row.description,
    locations: row.locations,
    approximateLocation: row.approximateLocation,
    lostBetween:
      row.lostFrom && row.lostTo
        ? { from: row.lostFrom, to: row.lostTo }
        : null,
    location: row.location,
    timeDescription: row.timeDescription,
    details: row.details,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Margem para o relógio do browser estar um pouco à frente do da api. */
const CLOCK_SKEW_MS = 5 * 60_000;

@Injectable()
export class LostItemsService {
  private readonly logger = new Logger(LostItemsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  /**
   * Perda registada pelo formulário (US-31): grava-a, em nome de quem tem a sessão, e
   * publica `LostItemReported` na mesma transação (outbox), para a correspondência.
   * O evento não leva o dono, e o texto vai sem os dados pessoais que se reconhecem
   * (emails, telefones, IBAN), como no worker (T-13, NFR-02).
   */
  async create(dto: CreateLostItemDto, owner: AuthUser): Promise<LostItemView> {
    const lostFrom = new Date(dto.lostFrom);
    const lostTo = new Date(dto.lostTo);
    if (lostFrom.getTime() > lostTo.getTime()) {
      throw new BadRequestException(
        'O início do intervalo tem de ser antes do fim',
      );
    }
    if (lostTo.getTime() > Date.now() + CLOCK_SKEW_MS) {
      throw new BadRequestException('A hora da perda não pode ser no futuro');
    }
    const locations = [...new Set(dto.locations)];
    const approximateLocation = dto.approximateLocation ?? false;

    const report = await this.prisma.$transaction(async (tx) => {
      const created = await tx.lostItemReport.create({
        data: {
          ownerId: owner.id,
          description: dto.description,
          locations,
          approximateLocation,
          lostFrom,
          lostTo,
          details: dto.details,
        },
        select: ROW,
      });
      await this.outbox.add(
        tx,
        createEvent<LostItemReported>({
          type: 'LostItemReported',
          lostReportId: created.id,
          description: redactPersonalData(created.description),
          ...(created.details && {
            additionalDescription: redactPersonalData(created.details),
          }),
          locations,
          approximateLocation,
          lostBetween: {
            from: lostFrom.toISOString(),
            to: lostTo.toISOString(),
          },
        }),
      );
      return toView(created);
    });
    // Só o ID no log: a descrição fica fora (NFR-02).
    this.logger.log(`Perda ${report.id} registada`);
    return report;
  }

  /**
   * Perda registada pelo assistente (walking skeleton): local e hora em texto, por isso
   * ainda não vai para a correspondência. A US-05 passa-a a usar o `create`.
   */
  async createFromChat(
    data: ChatLostItem,
    owner: AuthUser,
  ): Promise<LostItemView> {
    const created = await this.prisma.lostItemReport.create({
      data: { ...data, ownerId: owner.id },
      select: ROW,
    });
    return toView(created);
  }

  /** Um registo, para quem o pode ver: o dono, o vigilante e o administrador. */
  async findFor(id: string, user: AuthUser): Promise<LostItemView> {
    const row = await this.prisma.lostItemReport.findUnique({
      where: { id },
      select: { ...ROW, ownerId: true },
    });
    // A perda de outro membro dá 404, como se não existisse: não diz que existe.
    if (!row || (user.role === 'MEMBER' && row.ownerId !== user.id)) {
      throw new NotFoundException(`Lost item report ${id} not found`);
    }
    return toView(row);
  }

  /** Um registo, sem verificar quem pede. Só para uso interno (por exemplo, o balcão). */
  async findOne(id: string): Promise<LostItemView> {
    const row = await this.prisma.lostItemReport.findUnique({
      where: { id },
      select: ROW,
    });
    if (!row) {
      throw new NotFoundException(`Lost item report ${id} not found`);
    }
    return toView(row);
  }
}
