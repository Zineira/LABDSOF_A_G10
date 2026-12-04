import { Controller, Get } from '@nestjs/common';
import { Public, Roles } from '../auth/decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Dados de referência da custódia (EN-12): locais de entrega e categorias. */
@Controller()
export class CustodyController {
  constructor(private readonly prisma: PrismaService) {}

  /** Onde e quando se pode entregar um objeto encontrado. Sem login (US-32). */
  @Public()
  @Get('drop-off-points')
  dropOffPoints() {
    return this.prisma.dropOffPoint.findMany({
      select: { id: true, name: true, openingHours: true },
      orderBy: { name: 'asc' },
    });
  }

  /** Categorias para o formulário do vigilante. */
  @Roles('GUARD', 'ADMIN')
  @Get('categories')
  categories() {
    return this.prisma.category.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }
}
