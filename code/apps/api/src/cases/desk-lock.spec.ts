import { lockedUntil } from './desk-lock.js';

const RULE = { limit: 3, hours: 24 };
const at = (text: string) => new Date(`2026-12-${text}:00.000Z`);

describe('lockedUntil', () => {
  it('does not lock below the limit', () => {
    expect(
      lockedUntil([at('10T09:00'), at('10T10:00')], RULE, at('10T11:00')),
    ).toBeNull();
  });

  it('locks for 24 hours after the third rejection in 24 hours', () => {
    const rejections = [at('10T10:00'), at('10T09:00'), at('10T15:00')];

    expect(lockedUntil(rejections, RULE, at('10T16:00'))).toEqual(
      at('11T15:00'),
    );
  });

  it('unlocks when the 24 hours are over', () => {
    const rejections = [at('10T09:00'), at('10T10:00'), at('10T15:00')];

    expect(lockedUntil(rejections, RULE, at('11T15:00'))).toBeNull();
  });

  it('does not lock when the rejections are more than 24 hours apart', () => {
    const rejections = [at('10T09:00'), at('10T20:00'), at('11T10:00')];

    expect(lockedUntil(rejections, RULE, at('11T11:00'))).toBeNull();
  });

  it('keeps the lock even if some rejections have already left the window', () => {
    const rejections = [at('10T09:00'), at('10T10:00'), at('11T08:00')];

    expect(lockedUntil(rejections, RULE, at('12T07:00'))).toEqual(
      at('12T08:00'),
    );
  });

  it('never locks with a limit of 0', () => {
    const now = at('10T10:00');

    expect(
      lockedUntil([now, now, now], { limit: 0, hours: 24 }, now),
    ).toBeNull();
  });
});
