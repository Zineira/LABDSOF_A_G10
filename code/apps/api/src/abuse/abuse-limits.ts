import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Os limites contra abuso (US-23, T-02, T-10 e T-19 do doc 12). Cada um muda-se por
 * variável de ambiente, e 0 desliga-o (por exemplo, num teste de carga).
 */
@Injectable()
export class AbuseLimits {
  /** Pedidos à api por minuto, por IP. Folgado: muitas pessoas podem sair pelo mesmo IP. */
  readonly ipPerMinute: number;
  /** Mensagens ao assistente, por pessoa. Cada resposta ocupa o CPU 16 a 30 s. */
  readonly chatPerMinute: number;
  readonly chatPerDay: number;
  /** Mensagens da mesma pessoa a que o assistente responde ao mesmo tempo. */
  readonly chatConcurrent: number;
  /** Perdas no estado «Aberto», por pessoa. */
  readonly openLostReports: number;
  /** Posses rejeitadas no balcão, dentro da janela, que bloqueiam a pessoa. */
  readonly deskRejections: number;
  /** A janela em que se contam as rejeições e a duração do bloqueio, em horas. */
  readonly deskLockHours: number;

  constructor(config: ConfigService) {
    const read = (name: string, fallback: number) => {
      const raw = config.get<string>(name);
      if (raw === undefined || raw === '') return fallback;
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 0) {
        throw new Error(`${name} tem de ser um número inteiro, 0 ou mais`);
      }
      return value;
    };
    this.ipPerMinute = read('LIMIT_IP_PER_MINUTE', 300);
    this.chatPerMinute = read('LIMIT_CHAT_PER_MINUTE', 10);
    this.chatPerDay = read('LIMIT_CHAT_PER_DAY', 100);
    this.chatConcurrent = read('LIMIT_CHAT_CONCURRENT', 2);
    this.openLostReports = read('LIMIT_OPEN_LOST_REPORTS', 10);
    this.deskRejections = read('LIMIT_DESK_REJECTIONS', 3);
    this.deskLockHours = read('LIMIT_DESK_LOCK_HOURS', 24);
  }
}
