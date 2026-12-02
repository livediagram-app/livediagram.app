// The canvas's arrow label pass (docs/specs/008-canvas/arrow-labels.md): every label laid
// out once per element change, by the same engine the export uses, and handed
// to each ArrowView.
//
// Labels see each other, so one element change can move any label; but most
// changes move none. A render equal by value (sameLabelRender) to the last pass's is that same object, so an
// arrow whose label did not move gives its element row nothing new to draw
// (docs/specs/008-canvas/canvas-performance.md "A drop redraws what it reached").

import { useMemo, useState } from 'react';
import { useStableHandlers } from '../ui/useStableHandlers';
import { publishLabelPlate } from '../../lib/label-plates';
import {
  DEFAULT_ARROW_LABEL_LAYOUT_OPTIONS,
  arrowLabelPass,
  labelClaimGrid,
  layoutArrowLabel,
  type ArrowLabelLayout,
} from '@liveworkspace/element-model/arrow-label-layout';
import { arrowLabelFontStack } from '@liveworkspace/element-model/svg-render-arrows';
import { type ArrowElement, type Element } from '@liveworkspace/element-model/element';
import { type Finish } from '@liveworkspace/element-model/finish';
import { type ArrowLabelLayoutOptions } from '@liveworkspace/element-model/arrow-label-blocks';
import { type ElementId } from '@liveworkspace/model-core/basics';
import { type Rect } from '@liveworkspace/model-core/geometry-primitives';

export type ArrowLabelRender = { layout: ArrowLabelLayout | null; knockouts: Rect[] };

const NONE: ArrowLabelRender = { layout: null, knockouts: [] };

const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b ||
  (!!a && !!b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);

export function sameLabelRender(a: ArrowLabelRender, b: ArrowLabelRender): boolean {
  if (a.knockouts.length !== b.knockouts.length) return false;
  if (!a.knockouts.every((k, i) => sameRect(k, b.knockouts[i]!))) return false;
  const x = a.layout;
  const y = b.layout;
  if (x === y) return true;
  if (!x || !y) return false;
  return (
    x.mode === y.mode &&
    x.center.x === y.center.x &&
    x.center.y === y.center.y &&
    x.width === y.width &&
    x.height === y.height &&
    x.fontPx === y.fontPx &&
    x.lines.length === y.lines.length &&
    x.lines.every((l, i) => l === y.lines[i]) &&
    sameRect(x.knockout, y.knockout)
  );
}

export function useArrowLabelLayouts(
  elements: Element[],
  hasArrows: boolean,
  tabFont: string | undefined,
  // Re-lay out whenever webfonts land (useFontEpoch): labels measured in a
  // fallback face wrap differently to the real one.
  fontEpoch: number,
  options: Partial<ArrowLabelLayoutOptions> = {},
  // The tab's finish (docs/specs/008-canvas/finish.md): a Sketch caption measures in the handwriting font.
  tabFinish?: Finish,
) {
  // `options` arrives as a fresh object every render. Hold one per value (by
  // its JSON), so the layout below re-runs only when the options change.
  const optionsKey = JSON.stringify(options);
  const [heldOptions, setHeldOptions] = useState({ key: optionsKey, options });
  if (heldOptions.key !== optionsKey) setHeldOptions({ key: optionsKey, options });
  const stableOptions = heldOptions.key === optionsKey ? heldOptions.options : options;
  // The last pass's renders, which an unchanged label keeps (a cache, so the pass stays a pure memo of its inputs).
  const [held] = useState(() => new Map<ElementId, ArrowLabelRender>());
  const renders = useMemo(() => {
    const next = new Map<ElementId, ArrowLabelRender>();
    if (!hasArrows) return next;
    const fontFamilyOf = (a: ArrowElement) => arrowLabelFontStack(a, tabFont, tabFinish);
    // The font epoch makes words measured in a fallback face measure again once webfonts land.
    const pass = arrowLabelPass(elements, {
      ...stableOptions,
      fontFamilyOf,
      fontEpoch,
    });
    for (const el of elements) {
      if (el.type !== 'arrow') continue;
      const knockouts = pass.knockoutsOf(el.id);
      const layout = pass.layouts.get(el.id) ?? null;
      // Each plate for a fit to frame without a second pass (label-plates.ts).
      publishLabelPlate(el, layout);
      if (!layout && knockouts.length === 0) continue;
      const render = { layout, knockouts };
      const was = held.get(el.id);
      next.set(el.id, was && sameLabelRender(was, render) ? was : render);
    }
    held.clear();
    for (const [id, render] of next) held.set(id, render);
    return next;
  }, [elements, hasArrows, tabFont, tabFinish, fontEpoch, stableOptions, held]);

  // Lays out an arrow's label for text being typed, against the other labels
  // as placed, so the editor sits and wraps where the label will land.
  const latestDraftLayout = useMemo(() => {
    // Every label's claimed rect, in a grid built once per pass: a draft asks its neighbourhood, less its own
    // (docs/specs/008-canvas/canvas-performance.md "Arrow labels ask their neighbourhood").
    const claims = labelClaimGrid([...renders].map(([id, r]) => [id, r.layout] as const));
    // `over`: the elements as a drag preview draws them (docs/specs/008-canvas/drag-preview.md), for a
    // previewed arrow's label.
    return (arrow: ArrowElement, text: string, over?: Element[]): ArrowLabelLayout | null =>
      layoutArrowLabel(arrow, text, {
        elements: over ?? elements,
        claimed: [],
        claimedGrid: { grid: claims, except: arrow.id },
        options: {
          ...DEFAULT_ARROW_LABEL_LAYOUT_OPTIONS,
          ...stableOptions,
          fontFamilyOf: (a) => arrowLabelFontStack(a, tabFont, tabFinish),
          fontEpoch,
        },
      });
  }, [renders, elements, tabFont, tabFinish, stableOptions, fontEpoch]);
  // One identity for the editor's lifetime, laying out against the newest pass, so every ArrowView's
  // memo holds across element changes (docs/specs/008-canvas/canvas-performance.md).
  const { draftLayout } = useStableHandlers({ draftLayout: latestDraftLayout });

  // Stable per layout pass: the selection derivation is memoised on it.
  return useMemo(
    () => ({
      renderOf: (id: ElementId): ArrowLabelRender => renders.get(id) ?? NONE,
      // Where an arrow's label is drawn, if it has one: the toolbars clear it
      // as part of its arrow.
      labelRectOf: (id: ElementId): Rect | null => {
        const layout = renders.get(id)?.layout;
        return layout ? labelPlate(layout) : null;
      },
      draftLayout,
    }),
    [renders, draftLayout],
  );
}

export type ArrowLabels = ReturnType<typeof useArrowLabelLayouts>;

// The label's drawn box: its plate, centred on the label anchor.
export function labelPlate(l: ArrowLabelLayout): Rect {
  return {
    x: l.center.x - l.width / 2,
    y: l.center.y - l.height / 2,
    width: l.width,
    height: l.height,
  };
}
