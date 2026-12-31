import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { CurrentUser } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { CreateLostItemDto } from './dto/create-lost-item.dto.js';
import { LostItemsService } from './lost-items.service.js';

@Controller('lost-items')
export class LostItemsController {
  constructor(
    private readonly lostItems: LostItemsService,
    private readonly audit: AuditService,
  ) {}

  @Post()
  create(@Body() dto: CreateLostItemDto, @CurrentUser() user: AuthUser) {
    return this.lostItems.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateLostItemDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.lostItems.update(id, dto, user);
  }

  /**
   * Uma perda. O membro só abre as suas; o vigilante e o administrador abrem qualquer
   * uma, por isso a consulta deles fica na auditoria (US-03, regra 14).
   */
  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const report = await this.lostItems.findFor(id, user);
    if (user.role !== 'MEMBER') {
      await this.audit.recordRead({
        action: 'LOST_REPORT_VIEWED',
        actor: user,
        targetId: report.id,
      });
    }
    return report;
  }
}
