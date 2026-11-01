import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export type CreateFoundItem = {
  description: string;
  location?: string;
  timeDescription?: string;
  details?: string;
};

// Sem endpoint próprio por agora: os detalhes são privados e ainda não há autenticação (FB-01).
@Injectable()
export class FoundItemsService {
  constructor(private readonly prisma: PrismaService) {}

  create(data: CreateFoundItem) {
    return this.prisma.foundItemReport.create({ data });
  }
}
