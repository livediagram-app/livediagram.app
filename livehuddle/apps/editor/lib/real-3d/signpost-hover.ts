// What hovering a Signpost says in Real 3D (docs/specs/009-elements/team-pieces.md "Pressing an arm in Real 3D"):
// the arm under the pointer, found by the height it meets the post at (signpost-arms.ts), in the words of the flat
// face's own board button (SignpostFace), so both views say the same.

import { ELEMENT_KIND_ATTR } from '@/lib/avatar-click-intent';
import { real3DPieceHitAt } from './real-3d-pick';
import { signpostArmPressedAt } from './signpost-arms';

const EMPTY_PREFIX = 'Signpost. ';

/** What hovering a point says, when it is over a Signpost's model in Real 3D; null over anything else. */
export function signpostHoverText(clientX: number, clientY: number): string | null {
  const hit = real3DPieceHitAt(clientX, clientY);
  if (!hit || typeof document === 'undefined') return null;
  const host = document.querySelector(`[data-element-id="${CSS.escape(hit.id)}"]`);
  if (!host || host.getAttribute(ELEMENT_KIND_ATTR) !== 'signpost') return null;
  const index = signpostArmPressedAt(clientX, clientY, hit.id);
  const arm =
    host.querySelector(`[data-signpost-arm="${index}"]`) ??
    host.querySelector('[data-signpost-arm="0"]');
  const label = arm?.getAttribute('aria-label');
  if (label) return label;
  const empty = host.querySelector('[role="img"][aria-label]')?.getAttribute('aria-label');
  return empty?.startsWith(EMPTY_PREFIX) ? empty.slice(EMPTY_PREFIX.length) : null;
}
