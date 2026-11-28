'use client';

// A held Hot Desk's status dot (docs/specs/009-elements/team-pieces.md "Focus Light" "Automatically on a Hot Desk"): a
// small dot at the start of its raised name card, red or green as a Focus Light on the desk would glow, and none while
// the light would be off. Its own component, so the dot alone wakes when the sitter's status changes.
import { useDeskLight } from '@/lib/office/focus-lights';
import { focusLightTone } from './FocusLightFace';

export function HotDeskLightDot({ deskId, cx, cy }: { deskId: string; cx: number; cy: number }) {
  const state = useDeskLight(deskId);
  const tone = state ? focusLightTone(state.light) : null;
  if (!tone) return null;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={2.2}
      fill={tone}
      stroke="#ffffff"
      strokeWidth={0.6}
      data-hot-desk-light={state!.light}
      aria-hidden
    />
  );
}
