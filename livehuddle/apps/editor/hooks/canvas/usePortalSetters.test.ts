import { createShape } from '@livehuddle/document';
import { describe, expect, it } from 'vitest';
import { clearOfPortals } from './usePortalSetters';

describe('clearOfPortals', () => {
  const source = createShape('portal', 0, 0);
  const step = source.width + 96;

  it('keeps a spot nothing covers', () => {
    expect(clearOfPortals([source], step, source)).toBe(step);
  });

  it('steps past partners already standing there', () => {
    const first = createShape('portal', step, 0);
    const second = createShape('portal', 2 * step, 0);
    expect(clearOfPortals([source, first, second], step, source)).toBe(3 * step);
  });

  it('ignores anything that is not a portal', () => {
    const chair = createShape('chair', step, 0);
    expect(clearOfPortals([source, chair], step, source)).toBe(step);
  });
});
