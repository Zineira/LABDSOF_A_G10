import { Injectable } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import type {
  Candidate,
  ProjectionEntry,
  ProjectionStore,
} from './projection.js';

/**
 * A projeção na base de dados, no schema `matching` (EN-14). Sobrevive a um reinício do
 * worker: as perdas e os objetos anteriores continuam a poder ser sugeridos.
 */
@Injectable()
export class PrismaProjectionStore implements ProjectionStore {
  constructor(private readonly prisma: PrismaService) {}

  async hasProcessed(eventId: string): Promise<boolean> {
    const row = await this.prisma.processedEvent.findUnique({
      where: { eventId },
      select: { eventId: true },
    });
    return row !== null;
  }

  async markProcessed(eventId: string): Promise<void> {
    await this.prisma.processedEvent.createMany({
      data: [{ eventId }],
      skipDuplicates: true,
    });
  }

  async upsert(entry: ProjectionEntry): Promise<void> {
    const data = {
      category: entry.category ?? null,
      description: entry.description,
      locations: entry.locations,
      approximateLocation: entry.approximateLocation,
      dateFrom: new Date(entry.dates.from),
      dateTo: new Date(entry.dates.to),
    };
    await this.prisma.projectionEntry.upsert({
      where: { side_id: { side: entry.side, id: entry.id } },
      create: { side: entry.side, id: entry.id, ...data },
      update: data,
    });
  }

  async find(
    side: ProjectionEntry['side'],
    id: string,
  ): Promise<ProjectionEntry | null> {
    const row = await this.prisma.projectionEntry.findUnique({
      where: { side_id: { side, id } },
    });
    if (!row) return null;
    return {
      side,
      id: row.id,
      ...(row.category !== null && { category: row.category }),
      description: row.description,
      locations: row.locations,
      approximateLocation: row.approximateLocation,
      dates: {
        from: row.dateFrom.toISOString(),
        to: row.dateTo.toISOString(),
      },
    };
  }

  async forgetCandidates(lostReportId: string): Promise<void> {
    await this.prisma.candidate.deleteMany({ where: { lostReportId } });
  }

  /**
   * O ID da perda fica em `processed_events`, como o de um evento já tratado: assim, um
   * `LostItemReported` atrasado (numa repetição do broker) não volta a criar a cópia.
   */
  async eraseReport(lostReportId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.processedEvent.createMany({
        data: [{ eventId: lostReportId }],
        skipDuplicates: true,
      }),
      this.prisma.projectionEntry.deleteMany({
        where: { side: 'lost', id: lostReportId },
      }),
      this.prisma.candidate.deleteMany({ where: { lostReportId } }),
    ]);
  }

  wasErased(lostReportId: string): Promise<boolean> {
    return this.hasProcessed(lostReportId);
  }

  async listSide(side: ProjectionEntry['side']): Promise<ProjectionEntry[]> {
    const rows = await this.prisma.projectionEntry.findMany({
      where: { side },
    });
    return rows.map((row) => ({
      side,
      id: row.id,
      ...(row.category !== null && { category: row.category }),
      description: row.description,
      locations: row.locations,
      approximateLocation: row.approximateLocation,
      dates: {
        from: row.dateFrom.toISOString(),
        to: row.dateTo.toISOString(),
      },
    }));
  }

  async filterNew(candidates: Candidate[]): Promise<Candidate[]> {
    if (candidates.length === 0) return [];
    const existing = await this.prisma.candidate.findMany({
      where: {
        OR: candidates.map(({ lostReportId, foundItemId }) => ({
          lostReportId,
          foundItemId,
        })),
      },
      select: { lostReportId: true, foundItemId: true },
    });
    const known = new Set(
      existing.map((c) => `${c.lostReportId}:${c.foundItemId}`),
    );
    return candidates.filter(
      (c) => !known.has(`${c.lostReportId}:${c.foundItemId}`),
    );
  }

  async addCandidates(candidates: Candidate[]): Promise<Candidate[]> {
    const fresh = await this.filterNew(candidates);
    if (fresh.length > 0) {
      await this.prisma.candidate.createMany({
        data: fresh,
        skipDuplicates: true,
      });
    }
    return fresh;
  }
}
