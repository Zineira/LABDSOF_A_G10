import { Global, Module } from '@nestjs/common';
import {
  EventPublisher,
  EventSubscriber,
  InMemoryEventBus,
} from './event-bus.js';

/** Global: qualquer módulo injeta `EventPublisher` e `EventSubscriber` sem importar nada. */
@Global()
@Module({
  providers: [
    InMemoryEventBus,
    { provide: EventPublisher, useExisting: InMemoryEventBus },
    { provide: EventSubscriber, useExisting: InMemoryEventBus },
  ],
  exports: [EventPublisher, EventSubscriber],
})
export class EventsModule {}
