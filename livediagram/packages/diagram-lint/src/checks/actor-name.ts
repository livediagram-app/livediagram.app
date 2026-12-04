// Part of `label-collision` (warning): an actor whose name is not set under its figure writes it across the stick
// figure, the name's own box being the figure's (an AWS diagram's "Users" over its arms). The figure leaves a band
// under its feet for the name only when the name sits at the bottom (actor-figure.ts).

import { refOf } from '../context';
import { fixes } from '../fixes';
import type { Check } from './types';

export const actorNameOnFigure: Check = (ctx) =>
  ctx.boxes.flatMap((box) => {
    if (box.type !== 'shape' || box.shape !== 'actor') return [];
    const label: unknown = Reflect.get(box, 'label');
    if (typeof label !== 'string' || label.trim() === '') return [];
    if ((box.textAlignY ?? 'middle') === 'bottom') return [];
    const ref = refOf(ctx, box.id);
    return [
      {
        code: 'label-collision' as const,
        refs: [ref],
        message: `${ref} name is written over its figure`,
        fix: fixes.actorName(ctx.source, ref),
        at: { x: box.x, y: box.y },
      },
    ];
  });
