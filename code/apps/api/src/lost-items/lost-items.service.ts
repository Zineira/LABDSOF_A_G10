import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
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

/** Uma sala do catálogo (B201). Só o edifício (B) ou texto livre não são. */
const ROOM_CODE = /^[A-Z]\d{3}$/;

/**
 * Exato só com uma sala do catálogo. A api decide, para quem a chama diretamente não
 * dar a texto livre o peso de uma sala; o cliente só pode tornar o local mais aproximado.
 */
function isApproximate(locations: string[], said: boolean | undefined) {
  return (
    said === true || !(locations.length === 1 && ROOM_CODE.test(locations[0]))
  );
}

/** O texto da pessoa sem os dados pessoais, dentro do tamanho do contrato do evento. */
function forEvent(text: string): string {
  return redactPersonalData(text).slice(0, 500);
}

/** Quem registou uma perda. Só para uso interno: nunca sai num evento (NFR-02). */
export type LostReportOwner = { id: string; name: string; email: string };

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
    const approximateLocation = isApproximate(
      locations,
      dto.approximateLocation,
    );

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
          description: forEvent(created.description),
          ...(created.details && {
            additionalDescription: forEvent(created.details),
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

  /**
   * Quem registou a perda, para o aviso (F5) e para o balcão (F3). `null` se a perda não
   * existir ou não tiver dono (registos de antes do login).
   */
  async ownerOf(lostReportId: string): Promise<LostReportOwner | null> {
    if (!isUUID(lostReportId)) return null;
    const report = await this.prisma.lostItemReport.findUnique({
      where: { id: lostReportId },
      select: { ownerId: true },
    });
    if (!report?.ownerId) return null;
    return this.prisma.user.findUnique({
      where: { id: report.ownerId },
      select: { id: true, name: true, email: true },
    });
  }

  /**
   * Um registo, sem verificar quem pede. Só para uso interno: o balcão (F3, #209)
   * confirma que a perda existe. Não ligar a um endpoint; para isso há o `findFor`.
   */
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
