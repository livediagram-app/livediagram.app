// Part of `label-overflow` (warning): a label the render still cuts though its lines fit, because a box is narrower
// than its longest word (the word breaks mid-way, "CloudFron" / "t") or a frame or boundary is narrower than its
// heading (the heading wraps out of its band or tab). The fix widens the box to what it needs (label-fit.ts).

import { headingShortfall, isBoxed, wordShortfall, type BoxedElement } from '@livediagram/document';
import { refOf } from '../context';
import { fixes } from '../fixes';
import type { Check } from './types';

export const labelWordCut: Check = (ctx) => {
  // Headings are a container's (frames and boundaries are not lint boxes); words are a box's.
  const lintBoxes = new Set(ctx.boxes.map((b) => b.id));
  const all: BoxedElement[] = ctx.visible.filter(isBoxed);
  return all.flatMap((box) => {
    const heading = headingShortfall(box, 1);
    const word = heading || !lintBoxes.has(box.id) ? { word: '', by: 0 } : wordShortfall(box, 1);
    const by = heading || word.by;
    if (by === 0) return [];
    const ref = refOf(ctx, box.id);
    return [
      {
        code: 'label-overflow' as const,
        refs: [ref],
        message: heading
          ? `${ref} heading is wider than its box`
          : `${ref} word "${word.word}" breaks: its box is narrower than the word`,
        fix: fixes.labelWordCut(ctx.source, ref, Math.ceil(box.width + by)),
        at: { x: box.x, y: box.y },
      },
    ];
  });
};
