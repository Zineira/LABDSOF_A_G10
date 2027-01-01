import type { NestExpressApplication } from '@nestjs/platform-express';

/**
 * O browser não fala com a api: os pedidos vêm da web, com o IP da pessoa no
 * `X-Forwarded-For`. O cabeçalho só conta se vier da máquina ou da rede interna, para um
 * cliente de fora não poder inventar o IP e fugir ao limite.
 */
export function trustInternalProxies(app: NestExpressApplication) {
  app.set('trust proxy', ['loopback', 'linklocal', 'uniquelocal']);
}
