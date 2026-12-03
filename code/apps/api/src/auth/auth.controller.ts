import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Post,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { CurrentUser, Public } from './decorators.js';
import { MockLoginDto } from './dto/mock-login.dto.js';
import type { AuthUser } from './session-token.js';

@Controller('auth')
export class AuthController {
  private readonly mockLoginEnabled: boolean;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService,
  ) {
    this.mockLoginEnabled = config.get('MOCK_LOGIN_ENABLED') === 'true';
  }

  /** Lista para a página de login. Sem a flag, responde 404, como se não existisse. */
  @Public()
  @Get('test-users')
  testUsers() {
    this.requireMockLogin();
    return this.auth.testUsers();
  }

  @Public()
  @Post('mock-login')
  @HttpCode(200)
  mockLogin(@Body() dto: MockLoginDto) {
    this.requireMockLogin();
    return this.auth.mockLogin(dto.userId);
  }

  /** Quem está autenticado. A web usa-o para mostrar o nome e o papel. */
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  private requireMockLogin() {
    if (!this.mockLoginEnabled) throw new NotFoundException();
  }
}
