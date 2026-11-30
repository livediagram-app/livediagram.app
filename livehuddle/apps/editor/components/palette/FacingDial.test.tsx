// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ChairFacing } from '@livehuddle/document';
import { screenFacings } from '@/lib/screen-facings';
import { FacingDial, facingWay, quartersBetween } from './FacingDial';

// docs/specs/009-elements/furniture-facing.md "Turning a placed piece": the toolbar's Facing dial, under every camera
// turn, picks a way outright as the fewest quarter turns.
afterEach(cleanup);

const FACINGS: ChairFacing[] = ['n', 'e', 's', 'w'];

describe('quartersBetween', () => {
  it('turns from any facing to any other in -1, 0, 1 or 2 quarters, landing on it, at every camera turn', () => {
    for (let quarter = 0; quarter < 4; quarter++) {
      const ways = screenFacings(quarter);
      for (const from of FACINGS)
        for (const to of FACINGS) {
          const q = quartersBetween(from, to, quarter);
          expect([-1, 0, 1, 2]).toContain(q);
          const i = ways.findIndex((t) => t.facing === from);
          expect(ways[(i + q + 4) % 4]!.facing, `${quarter} ${from}->${to}`).toBe(to);
          if (from === to) expect(q).toBe(0);
        }
    }
  });

  it('names a facing by the screen way it points under the camera', () => {
    for (let quarter = 0; quarter < 4; quarter++)
      for (const t of screenFacings(quarter)) expect(facingWay(t.facing, quarter)).toBe(t.way);
  });
});

describe('FacingDial', () => {
  it('checks the way the piece faces and picks another outright', () => {
    const onSetFacing = vi.fn();
    const ways = screenFacings(0);
    const down = ways.find((t) => t.way === 'Down')!;
    const left = ways.find((t) => t.way === 'Left')!;
    render(<FacingDial facing={down.facing} quarter={0} onSetFacing={onSetFacing} />);
    expect(screen.getByRole('radio', { name: 'Face Down' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByRole('radio', { name: 'Face Left' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Face Left' }));
    expect(onSetFacing).toHaveBeenCalledWith(left.facing);
  });
});
