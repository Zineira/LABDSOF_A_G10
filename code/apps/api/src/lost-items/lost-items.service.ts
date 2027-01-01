import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { AbuseBlocks } from '../abuse/abuse-blocks.js';
import { AbuseLimits } from '../abuse/abuse-limits.js';
import type { AuthUser } from '../auth/session-token.js';
import { createEvent } from '../events/event.js';
import { OutboxService } from '../events/outbox.service.js';
import type { LostReportStatus, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ANONYMIZED } from '../privacy/anonymized.js';
import { redactPersonalData } from '../privacy/personal-data.js';
import { CreateLostItemDto } from './dto/create-lost-item.dto.js';
import type { SuggestionValidated } from '../notifications/suggestion-validated.js';
import type { LostItemErased } from './lost-item-erased.js';
import type { LostItemReported } from './lost-item-reported.js';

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

const MINE = {
  id: true,
  status: true,
  description: true,
  locations: true,
  approximateLocation: true,
  caseCode: true,
  dropOffPointName: true,
  dropOffPointHours: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.LostItemReportSelect;

type MineRow = Prisma.LostItemReportGetPayload<{ select: typeof MINE }>;

/**
 * O que o dono vê das suas perdas (US-06). Segue o esquema `MyLostReport` do contrato.
 * Com uma possível correspondência, diz só onde e quando ir ao balcão, e o código do
 * caso: nada do objeto encontrado (FB-01).
 */
export type MyLostReport = {
  id: string;
  status: LostReportStatus;
  description: string;
  locations: string[];
  approximateLocation: boolean;
  caseCode: string | null;
  dropOffPoint: { name: string; openingHours: string } | null;
  createdAt: Date;
  updatedAt: Date;
};

function toMine(row: MineRow): MyLostReport {
  const possibleMatch = row.status === 'POSSIBLE_MATCH';
  return {
    id: row.id,
    status: row.status,
    description: row.description,
    locations: row.locations,
    approximateLocation: row.approximateLocation,
    caseCode: possibleMatch ? row.caseCode : null,
    dropOffPoint:
      possibleMatch && row.dropOffPointName && row.dropOffPointHours
        ? { name: row.dropOffPointName, openingHours: row.dropOffPointHours }
        : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Máximo de perdas na lista do dono (US-06). */
export const MY_REPORTS_LIMIT = 100;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Uma sala do catálogo (B201). Só o edifício (B) ou texto livre não são. */
const ROOM_CODE = /^[A-Z]\d{3}$/;
/** Um código do catálogo: o edifício (B), uma sala (B201) ou um espaço (H-PORTARIA). */
const SPACE_CODE = /^[A-Z](\d{3}|-[A-Z]+)?$/;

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

/** Os campos do formulário, já validados: os mesmos ao registar e ao editar. */
function readReport(dto: CreateLostItemDto) {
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
  return {
    description: dto.description,
    locations,
    approximateLocation: isApproximate(locations, dto.approximateLocation),
    lostFrom,
    lostTo,
  };
}

/** O `LostItemReported` de um registo, novo ou editado. Sem o dono (NFR-02). */
function reportedEvent(report: Row) {
  return createEvent<LostItemReported>({
    type: 'LostItemReported',
    lostReportId: report.id,
    description: forEvent(report.description),
    ...(report.details && {
      additionalDescription: forEvent(report.details),
    }),
    locations: report.locations,
    approximateLocation: report.approximateLocation,
    lostBetween: {
      from: report.lostFrom!.toISOString(),
      to: report.lostTo!.toISOString(),
    },
  });
}

@Injectable()
export class LostItemsService {
  private readonly logger = new Logger(LostItemsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly limits: AbuseLimits,
    private readonly blocks: AbuseBlocks,
  ) {}

  /**
   * Perda registada pelo formulário (US-31) ou pelo assistente (US-05): grava-a, em nome de quem tem a sessão, e
   * publica `LostItemReported` na mesma transação (outbox), para a correspondência.
   * O evento não leva o dono, e o texto vai sem os dados pessoais que se reconhecem
   * (emails, telefones, IBAN), como no worker (T-13, NFR-02).
   */
  async create(
    dto: CreateLostItemDto,
    owner: AuthUser,
    said: { location?: string; timeDescription?: string } = {},
  ): Promise<LostItemView> {
    const fields = readReport(dto);

    const report = await this.prisma.$transaction(async (tx) => {
      await this.checkOpenReports(tx, owner);
      const created = await tx.lostItemReport.create({
        data: {
          ...fields,
          ownerId: owner.id,
          details: dto.details,
          // Pelo assistente, também o local e a hora como a pessoa os disse (US-05).
          location: said.location,
          timeDescription: said.timeDescription,
        },
        select: ROW,
      });
      await this.outbox.add(tx, reportedEvent(created));
      return toView(created);
    });
    // Só o ID no log: a descrição fica fora (NFR-02).
    this.logger.log(`Perda ${report.id} registada`);
    return report;
  }

  /**
   * Um limite de perdas abertas por pessoa trava quem regista muitas para descobrir o que
   * está em custódia (US-23, T-19). O lock é por pessoa e dura a transação: sem ele, dois
   * pedidos ao mesmo tempo contavam as mesmas perdas e passavam os dois.
   */
  private async checkOpenReports(
    tx: Prisma.TransactionClient,
    owner: AuthUser,
  ): Promise<void> {
    const limit = this.limits.openLostReports;
    if (limit === 0) return;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${owner.id}, 0))`;
    const open = await tx.lostItemReport.count({
      where: { ownerId: owner.id, status: 'OPEN' },
    });
    if (open >= limit) {
      this.blocks.record('open_reports', owner.id);
      throw new ConflictException(
        `Já tens ${open} perdas em aberto, o máximo por pessoa.`,
      );
    }
  }

  /**
   * O dono corrige uma perda que ainda está a ser procurada (US-07). Volta a publicar
   * `LostItemReported` na mesma transação, para a correspondência correr de novo.
   */
  async update(
    id: string,
    dto: CreateLostItemDto,
    owner: AuthUser,
  ): Promise<LostItemView> {
    const fields = readReport(dto);
    const report = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.lostItemReport.updateMany({
        where: { id, ownerId: owner.id, status: 'OPEN' },
        data: {
          ...fields,
          details: dto.details ?? null,
          // O local e a hora em texto do assistente deixam de corresponder.
          location: null,
          timeDescription: null,
        },
      });
      if (count === 0) {
        await this.refuse(
          tx,
          id,
          owner,
          'Só se edita uma perda que ainda está a ser procurada',
        );
      }
      const updated = await tx.lostItemReport.findUniqueOrThrow({
        where: { id },
        select: ROW,
      });
      await this.outbox.add(tx, reportedEvent(updated));
      return toView(updated);
    });
    this.logger.log(`Perda ${report.id} editada`);
    return report;
  }

  /**
   * Passa a perda do dono a «Cancelada» (US-07), dentro da transação de quem chama, que
   * fecha também as sugestões (F4) e confirma que não há posse aprovada (F3).
   */
  async cancel(
    tx: Prisma.TransactionClient,
    id: string,
    owner: AuthUser,
  ): Promise<void> {
    const { count } = await tx.lostItemReport.updateMany({
      where: {
        id,
        ownerId: owner.id,
        status: { in: ['OPEN', 'POSSIBLE_MATCH'] },
      },
      data: { status: 'CANCELLED' },
    });
    if (count === 0) {
      await this.refuse(tx, id, owner, 'Esta perda já não se pode cancelar');
    }
  }

  /** A perda de outro membro dá 404; a própria, num estado que não deixa, dá 409. */
  private async refuse(
    tx: Prisma.TransactionClient,
    id: string,
    owner: AuthUser,
    conflict: string,
  ): Promise<never> {
    const row = await tx.lostItemReport.findUnique({
      where: { id },
      select: { ownerId: true },
    });
    if (row?.ownerId !== owner.id) {
      throw new NotFoundException(`Lost item report ${id} not found`);
    }
    throw new ConflictException(conflict);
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

  /** As perdas de quem tem a sessão, as mais recentes primeiro (US-06). */
  async listMine(owner: AuthUser): Promise<MyLostReport[]> {
    const rows = await this.prisma.lostItemReport.findMany({
      where: { ownerId: owner.id },
      orderBy: { createdAt: 'desc' },
      take: MY_REPORTS_LIMIT,
      select: MINE,
    });
    return rows.map(toMine);
  }

  /**
   * O vigilante validou uma sugestão para esta perda (US-14): passa a «Possível
   * correspondência», com o código do caso e o balcão (US-06). Só muda uma perda
   * aberta; uma segunda validação, ou uma perda já entregue ou cancelada, fica como está.
   */
  async markPossibleMatch(event: SuggestionValidated): Promise<boolean> {
    if (!UUID.test(event.lostReportId)) {
      this.logger.warn(
        `Sugestão ${event.suggestionId}: a perda ${event.lostReportId} não é um ID válido`,
      );
      return false;
    }
    const { count } = await this.prisma.lostItemReport.updateMany({
      where: { id: event.lostReportId, status: 'OPEN' },
      data: {
        status: 'POSSIBLE_MATCH',
        caseCode: event.caseCode,
        dropOffPointName: event.dropOffPoint.name,
        dropOffPointHours: event.dropOffPoint.openingHours,
      },
    });
    if (count === 0) {
      this.logger.log(
        `Sugestão ${event.suggestionId}: a perda ${event.lostReportId} não existe ou não está aberta`,
      );
      return false;
    }
    this.logger.log(`Perda ${event.lostReportId} com possível correspondência`);
    return true;
  }

  /**
   * Quem registou a perda, para o aviso (F5) e para o balcão (F3), com a descrição da
   * perda, lida na mesma consulta (US-36). `null` se a perda não existir ou não tiver
   * dono (registos de antes do login); nunca lança, para o aviso não ir para a DLQ.
   */
  async ownerOf(
    lostReportId: string,
  ): Promise<(LostReportOwner & { description: string }) | null> {
    if (!isUUID(lostReportId)) return null;
    const report = await this.prisma.lostItemReport.findUnique({
      where: { id: lostReportId },
      select: { ownerId: true, description: true },
    });
    if (!report?.ownerId) return null;
    const owner = await this.prisma.user.findUnique({
      where: { id: report.ownerId },
      select: { id: true, name: true, email: true },
    });
    return owner && { ...owner, description: report.description };
  }

  /**
   * O objeto destas correspondências já não está em custódia (US-25): a perda volta a
   * «Aberto», sem o código do caso, para o dono não ir ao balcão à procura dele.
   */
  async reopenCases(
    tx: Prisma.TransactionClient,
    caseCodes: string[],
  ): Promise<void> {
    if (caseCodes.length === 0) return;
    await tx.lostItemReport.updateMany({
      where: { caseCode: { in: caseCodes }, status: 'POSSIBLE_MATCH' },
      data: {
        status: 'OPEN',
        caseCode: null,
        dropOffPointName: null,
        dropOffPointHours: null,
      },
    });
  }

  /**
   * As perdas por resolver registadas antes de `before` expiram (US-25), exceto as de
   * `waiting`, que têm um objeto à espera no balcão. Também expira uma «Possível
   * correspondência» cujo objeto foi entregue a outra pessoa. Devolve os IDs.
   */
  async expireOpen(
    tx: Prisma.TransactionClient,
    before: Date,
    waiting: string[],
  ): Promise<string[]> {
    const rows = await tx.lostItemReport.updateManyAndReturn({
      where: {
        status: { in: ['OPEN', 'POSSIBLE_MATCH'] },
        createdAt: { lt: before },
        id: { notIn: waiting },
      },
      data: { status: 'EXPIRED' },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  /**
   * Anonimiza as perdas fechadas antes de `before` (US-25): saem o dono e tudo o que a
   * pessoa escreveu. Ficam o estado, as datas e os códigos de espaço, para as
   * estatísticas (a mesma regra da US-04). Devolve os IDs.
   */
  anonymizeClosed(
    tx: Prisma.TransactionClient,
    before: Date,
  ): Promise<string[]> {
    return this.anonymize(tx, {
      status: { in: ['RESOLVED', 'CANCELLED', 'EXPIRED'] },
      updatedAt: { lt: before },
      description: { not: ANONYMIZED },
    });
  }

  /** Todas as perdas do dono, com tudo o que escreveu, para as exportar (US-04). */
  async exportMine(owner: AuthUser): Promise<LostItemView[]> {
    const rows = await this.prisma.lostItemReport.findMany({
      where: { ownerId: owner.id },
      orderBy: { createdAt: 'desc' },
      select: ROW,
    });
    return rows.map(toView);
  }

  /** Os IDs das perdas do dono, dentro da transação de quem as vai apagar (US-04). */
  async idsOf(
    tx: Prisma.TransactionClient,
    owner: AuthUser,
  ): Promise<string[]> {
    const rows = await tx.lostItemReport.findMany({
      where: { ownerId: owner.id },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  /**
   * O dono apaga os seus dados (US-04): as perdas por resolver são canceladas e todas
   * perdem o dono e o texto, pela mesma regra do fim do prazo (US-25). Pede ao worker que
   * apague a cópia e tira do outbox os eventos com a descrição. Devolve os IDs.
   */
  async erase(
    tx: Prisma.TransactionClient,
    owner: AuthUser,
    ids: string[],
  ): Promise<string[]> {
    const mine = { id: { in: ids }, ownerId: owner.id };
    await tx.lostItemReport.updateMany({
      where: { ...mine, status: { in: ['OPEN', 'POSSIBLE_MATCH'] } },
      data: { status: 'CANCELLED' },
    });
    const erased = await this.anonymize(tx, mine);
    await this.outbox.forgetReports(tx, erased);
    for (const lostReportId of erased) {
      await this.outbox.add(
        tx,
        createEvent<LostItemErased>({ type: 'LostItemErased', lostReportId }),
      );
    }
    return erased;
  }

  /** Tira o dono e tudo o que a pessoa escreveu. Devolve os IDs. */
  private async anonymize(
    tx: Prisma.TransactionClient,
    where: Prisma.LostItemReportWhereInput,
  ): Promise<string[]> {
    const rows = await tx.lostItemReport.updateManyAndReturn({
      where,
      data: {
        ownerId: null,
        description: ANONYMIZED,
        details: null,
        location: null,
        timeDescription: null,
        caseCode: null,
        dropOffPointName: null,
        dropOffPointHours: null,
      },
      select: { id: true, locations: true },
    });
    // Os locais podem ser texto livre (US-30): dessas perdas ficam só os códigos.
    for (const { id, locations } of rows) {
      const codes = locations.filter((location) => SPACE_CODE.test(location));
      if (codes.length === locations.length) continue;
      await tx.lostItemReport.update({
        where: { id },
        data: { locations: codes },
      });
    }
    return rows.map((row) => row.id);
  }

  /**
   * Quem registou a perda e todas as perdas dessa pessoa, para o balcão contar as posses
   * rejeitadas (US-23, F3). `null` se a perda não existir ou não tiver dono.
   */
  async reportsOfOwner(
    lostReportId: string,
  ): Promise<{ ownerId: string; reportIds: string[] } | null> {
    const report = await this.prisma.lostItemReport.findUnique({
      where: { id: lostReportId },
      select: { ownerId: true },
    });
    if (!report?.ownerId) return null;
    const rows = await this.prisma.lostItemReport.findMany({
      where: { ownerId: report.ownerId },
      select: { id: true },
    });
    return { ownerId: report.ownerId, reportIds: rows.map((row) => row.id) };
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
