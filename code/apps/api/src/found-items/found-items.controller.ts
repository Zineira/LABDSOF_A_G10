import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { CreateFoundItemDto } from './dto/create-found-item.dto.js';
import { ListFoundItemsDto } from './dto/list-found-items.dto.js';
import { FoundItemsService } from './found-items.service.js';

// Só o vigilante e o administrador: os membros nunca veem objetos encontrados (FB-01).
@Roles('GUARD', 'ADMIN')
@Controller('found-items')
export class FoundItemsController {
  constructor(private readonly foundItems: FoundItemsService) {}

  @Post()
  register(@Body() dto: CreateFoundItemDto, @CurrentUser() user: AuthUser) {
    return this.foundItems.register(dto, user);
  }

  /** O inventário da portaria, com filtros (US-26). */
  @Get()
  list(@Query() filters: ListFoundItemsDto) {
    return this.foundItems.list(filters);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.foundItems.findForGuard(id);
  }
}
