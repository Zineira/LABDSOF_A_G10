const HOUR = 60 * 60_000;

/**
 * Até quando a pessoa fica bloqueada no balcão, ou `null` se não estiver (US-23, T-01).
 * Bloqueia quando `limit` posses são rejeitadas dentro de `hours` horas, e o bloqueio dura
 * outras tantas a partir da última dessas rejeições.
 */
export function lockedUntil(
  rejections: Date[],
  { limit, hours }: { limit: number; hours: number },
  now: Date,
): Date | null {
  if (limit === 0 || hours === 0) return null;
  const window = hours * HOUR;
  const times = rejections.map((at) => at.getTime()).sort((a, b) => b - a);
  for (let last = 0; last + limit <= times.length; last += 1) {
    const until = times[last] + window;
    if (until <= now.getTime()) return null;
    if (times[last] - times[last + limit - 1] <= window) return new Date(until);
  }
  return null;
}
