import { Controller, Delete, Get } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators.js';
import type { AuthUser } from '../auth/session-token.js';
import { MyDataService } from './my-data.service.js';

@Controller('me/data')
export class MyDataController {
  constructor(private readonly myData: MyDataService) {}

  @Get()
  export(@CurrentUser() user: AuthUser) {
    return this.myData.export(user);
  }

  @Delete()
  erase(@CurrentUser() user: AuthUser) {
    return this.myData.erase(user);
  }
}
