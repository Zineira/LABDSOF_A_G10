import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CreateLostItemDto } from './dto/create-lost-item.dto.js';
import { LostItemsService } from './lost-items.service.js';

@Controller('lost-items')
export class LostItemsController {
  constructor(private readonly lostItems: LostItemsService) {}

  @Post()
  create(@Body() dto: CreateLostItemDto) {
    return this.lostItems.create(dto);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.lostItems.findOne(id);
  }
}
