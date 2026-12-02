// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createPinnedArrow, createShape } from '@liveworkspace/element-model/testing/elements';
import { type Element } from '@liveworkspace/element-model/element';
import { publishedLabelPlate } from '../../lib/label-plates';
import { useArrowLabelLayouts } from './useArrowLabelLayouts';

// docs/specs/008-canvas/canvas-performance.md: the label pass runs once per element change, and the
// draft layout every arrow view receives keeps its identity across passes, so a move does not
// re-render every arrow through it.

const a = createShape('square', 0, 0);
const b = createShape('square', 400, 0);
const BOARD: Element[] = [a, b, { ...createPinnedArrow(a.id, 'e', b.id, 'w'), label: 'Go' }];

describe('useArrowLabelLayouts', () => {
  it('keeps the draft layout across element changes', () => {
    const { result, rerender } = renderHook(
      ({ els }) => useArrowLabelLayouts(els, true, undefined, 1),
      {
        initialProps: { els: BOARD },
      },
    );
    const draft = result.current.draftLayout;
    rerender({ els: BOARD.map((el) => (el.id === b.id ? { ...el, x: 480 } : el)) });
    expect(result.current.draftLayout).toBe(draft);
  });

  // docs/specs/008-canvas/canvas-and-palette.md "Zoom & pan": a fit frames the plates the canvas laid out.
  it('publishes the plate of each arrow for a fit', () => {
    const plain = createPinnedArrow(b.id, 'w', a.id, 'e');
    const els = [...BOARD, plain];
    const { result } = renderHook(() => useArrowLabelLayouts(els, true, undefined, 1));
    expect(publishedLabelPlate(els[2]!)).toBe(result.current.renderOf(els[2]!.id).layout);
    expect(publishedLabelPlate(els[2]!)).toBeTruthy();
    expect(publishedLabelPlate(plain)).toBeNull();
    expect(publishedLabelPlate(a)).toBeUndefined();
  });
});
