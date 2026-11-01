import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateLostItemDto } from './dto/create-lost-item.dto.js';

@Injectable()
export class LostItemsService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateLostItemDto) {
    return this.prisma.lostItemReport.create({
      data: {
        description: dto.description,
        location: dto.location,
        timeDescription: dto.timeDescription,
        details: dto.details,
      },
    });
  }

  async findOne(id: string) {
    const report = await this.prisma.lostItemReport.findUnique({
      where: { id },
    });
    if (!report) {
      throw new NotFoundException(`Lost item report ${id} not found`);
    }
    return report;
  }
}
