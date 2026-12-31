import { Global, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AbuseBlocks } from './abuse-blocks.js';
import { AbuseLimits } from './abuse-limits.js';
import { ChatLimiter } from './chat-limiter.js';
import { IpLimitGuard } from './ip-limit.guard.js';
import { RetryAfterFilter } from './retry-after.filter.js';

/** Limites contra abuso (US-23, F3). Global: as perdas, o assistente e o balcão usam-nos. */
@Global()
@Module({
  providers: [
    AbuseLimits,
    AbuseBlocks,
    ChatLimiter,
    { provide: APP_GUARD, useClass: IpLimitGuard },
    { provide: APP_FILTER, useClass: RetryAfterFilter },
  ],
  exports: [AbuseLimits, AbuseBlocks, ChatLimiter],
})
export class AbuseModule {}
