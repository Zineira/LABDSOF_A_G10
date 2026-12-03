import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProcessedEvents } from './event-bus.js';

/** Eventos já tratados pelos consumidores da api, na tabela processed_events. */
@Injectable()
export class PrismaProcessedEvents implements ProcessedEvents {
  constructor(private readonly prisma: PrismaService) {}

  async has(consumer: string, eventId: string): Promise<boolean> {
    const row = await this.prisma.processedEvent.findUnique({
      where: { consumer_eventId: { consumer, eventId } },
    });
    return row !== null;
  }

  async add(consumer: string, eventId: string): Promise<void> {
    // ON CONFLICT DO NOTHING: duas entregas em paralelo do mesmo evento não falham.
    await this.prisma.processedEvent.createMany({
      data: [{ consumer, eventId }],
      skipDuplicates: true,
    });
  }
}
