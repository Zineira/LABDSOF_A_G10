import type { AuditService } from '../audit/audit.service.js';
import { metrics } from '../metrics/metrics.js';
import { AbuseBlocks } from './abuse-blocks.js';

const ana = { id: 'ana', role: 'MEMBER' as const };
const rui = { id: 'rui', role: 'MEMBER' as const };
const guard = { id: 'guard', role: 'GUARD' as const };

function setup() {
  const recordRead = vi.fn().mockResolvedValue(undefined);
  const blocks = new AbuseBlocks({ recordRead } as unknown as AuditService);
  return { blocks, recordRead };
}

const counted = async (reason: string) => {
  const metric = await metrics.getSingleMetric('abuse_blocks_total')!.get();
  return metric.values.find((v) => v.labels.reason === reason)?.value ?? 0;
};

describe('AbuseBlocks', () => {
  beforeEach(() => vi.useFakeTimers({ now: 0 }));
  afterEach(() => vi.useRealTimers());

  it('writes the block to the audit log, with the person and the limit', () => {
    const { blocks, recordRead } = setup();

    blocks.record('open_reports', ana);

    expect(recordRead).toHaveBeenCalledExactlyOnceWith({
      action: 'ABUSE_BLOCKED',
      actor: ana,
      targetId: undefined,
      detail: 'open_reports',
    });
  });

  it('keeps who asked and who is blocked apart at the desk', () => {
    const { blocks, recordRead } = setup();

    blocks.record('desk_rejections', guard, 'ana');

    expect(recordRead).toHaveBeenCalledExactlyOnceWith({
      action: 'ABUSE_BLOCKED',
      actor: guard,
      targetId: 'ana',
      detail: 'desk_rejections',
    });
  });

  it('writes one line per hour for the same person and limit, but counts every block', async () => {
    const { blocks, recordRead } = setup();
    const before = await counted('chat_rate');

    for (let i = 0; i < 50; i += 1) blocks.record('chat_rate', ana);
    expect(recordRead).toHaveBeenCalledTimes(1);
    expect(await counted('chat_rate')).toBe(before + 50);

    vi.advanceTimersByTime(60 * 60_000);
    blocks.record('chat_rate', ana);
    expect(recordRead).toHaveBeenCalledTimes(2);
  });

  it('writes other people and other limits apart', () => {
    const { blocks, recordRead } = setup();

    blocks.record('chat_rate', ana);
    blocks.record('chat_rate', rui);
    blocks.record('open_reports', ana);

    expect(recordRead).toHaveBeenCalledTimes(3);
  });

  it('writes a block by IP without a person, once an hour for all of them', () => {
    const { blocks, recordRead } = setup();

    blocks.record('ip');
    blocks.record('ip');

    expect(recordRead).toHaveBeenCalledExactlyOnceWith({
      action: 'ABUSE_BLOCKED',
      actor: undefined,
      targetId: undefined,
      detail: 'ip',
    });
  });
});
