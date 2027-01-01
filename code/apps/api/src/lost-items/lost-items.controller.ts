import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { CreateLostItemDto } from './dto/create-lost-item.dto.js';
import { LostItemsService } from './lost-items.service.js';

@Controller('lost-items')
export class LostItemsController {
  constructor(private readonly lostItems: LostItemsService) {}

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

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.lostItems.findFor(id, user);
  }
}
