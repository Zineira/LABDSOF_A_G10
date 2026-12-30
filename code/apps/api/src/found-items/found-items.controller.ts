import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { CreateFoundItemDto } from './dto/create-found-item.dto.js';
import { ListFoundItemsDto } from './dto/list-found-items.dto.js';
import { FoundItemsService } from './found-items.service.js';

// Só o vigilante e o administrador: os membros nunca veem objetos encontrados (FB-01).
@Roles('GUARD', 'ADMIN')
@Controller('found-items')
export class FoundItemsController {
  constructor(
    private readonly foundItems: FoundItemsService,
    private readonly audit: AuditService,
  ) {}

  @Post()
  register(@Body() dto: CreateFoundItemDto, @CurrentUser() user: AuthUser) {
    return this.foundItems.register(dto, user);
  }

  /**
   * O inventário da portaria, com filtros (US-26). Mostra os detalhes privados, por isso
   * fica na auditoria (US-03), com quantos objetos apareceram.
   */
  @Get()
  async list(
    @Query() filters: ListFoundItemsDto,
    @CurrentUser() user: AuthUser,
  ) {
    const items = await this.foundItems.list(filters);
    await this.audit.recordRead({
      action: 'INVENTORY_VIEWED',
      actor: user,
      detail: String(items.length),
    });
    return items;
  }

  /** Um objeto com os detalhes privados. Fica na auditoria (US-03). */
  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const item = await this.foundItems.findForGuard(id);
    await this.audit.recordRead({
      action: 'PRIVATE_DETAILS_VIEWED',
      actor: user,
      foundItemId: item.id,
    });
    return item;
  }
}
