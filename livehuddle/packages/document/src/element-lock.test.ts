import { describe, expect, it } from 'vitest';
import { isLocked, lockedElementIds, withLock } from './element-lock';
import type { Element } from './index';

// docs/specs/008-canvas/element-locking.md "What a lock is".
const grass = (extra: Record<string, unknown> = {}) =>
  ({
    id: 'g',
    type: 'shape',
    shape: 'grass',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    ...extra,
  }) as Element;

describe('element locking', () => {
  it('reads only `locked: true` as a lock', () => {
    expect(isLocked(grass({ locked: true }))).toBe(true);
    expect(isLocked(grass({ locked: false }))).toBe(false);
    expect(isLocked(grass())).toBe(false);
  });

  it('collects the locked ids, the same empty set when none is', () => {
    const a = grass({ id: 'a', locked: true });
    const b = grass({ id: 'b' });
    expect([...lockedElementIds([a, b])]).toEqual(['a']);
    expect(lockedElementIds([b])).toBe(lockedElementIds([]));
  });

  it('locks with true and unlocks by removing the field', () => {
    const locked = withLock(grass(), true);
    expect(locked).toMatchObject({ locked: true });
    const unlocked = withLock(locked, false);
    expect('locked' in unlocked).toBe(false);
    expect(withLock(grass({ locked: false }), false)).not.toHaveProperty('locked');
  });

  it('hands back the same element when nothing changes', () => {
    const plain = grass();
    const locked = grass({ locked: true });
    expect(withLock(plain, false)).toBe(plain);
    expect(withLock(locked, true)).toBe(locked);
  });
});
