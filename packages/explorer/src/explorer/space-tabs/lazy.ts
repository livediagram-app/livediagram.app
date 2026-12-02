'use client';

import { createElement } from 'react';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import type { SpaceHead as Head } from './SpaceHead';

/** The head of a space's page (its name, then the tab bar with the Trash tab's drop target), from its own chunk
 *  (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits"): a block of its height stands in
 *  while its code lands, so the open tab below it never moves. The Explorer fetches it once idle (lazy-panes.ts). */
export const SpaceHead = lazyPanel<Parameters<typeof Head>[0]>(
  'space-head',
  () => import('./SpaceHead').then((m) => m.SpaceHead),
  { fallback: SpaceHeadPlaceholder },
);

function SpaceHeadPlaceholder() {
  return createElement('div', {
    'aria-hidden': true,
    'data-space-head-placeholder': '',
    className: 'h-[124px] max-sm:h-[120px]',
  });
}
