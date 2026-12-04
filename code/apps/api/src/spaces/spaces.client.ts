import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Um espaço do catálogo do ISEP: edifício e sala (US-30). */
export type Space = { code: string; building: string; name: string };

/** Cliente HTTP do catálogo de espaços do ISEP (hoje, o simulador). */
@Injectable()
export class SpacesClient {
  private readonly url: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.url = config.get('SPACES_URL', 'http://localhost:4000');
    this.timeoutMs = Number(config.get('SPACES_TIMEOUT_MS', 2000));
  }

  async list(): Promise<Space[]> {
    const res = await fetch(`${this.url}/spaces`, {
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!res.ok) {
      throw new Error(`Catálogo de espaços respondeu ${res.status}`);
    }
    const body: unknown = await res.json();
    if (!Array.isArray(body) || !body.every(isSpace)) {
      throw new Error('Catálogo de espaços devolveu uma resposta inválida');
    }
    return body;
  }
}

function isSpace(value: unknown): value is Space {
  if (typeof value !== 'object' || value === null) return false;
  const { code, building, name } = value as Record<string, unknown>;
  return [code, building, name].every(
    (field) => typeof field === 'string' && field.length > 0,
  );
}
