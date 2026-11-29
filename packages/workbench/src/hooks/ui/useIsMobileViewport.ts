'use client';

import { useMediaQuery } from '@liveworkspace/ui';
import { landscapePhoneMediaQuery, phoneMediaQuery } from '../../lib/responsive';

// Reactive "is this a mobile viewport?": narrower than Tailwind's `sm` (640px), or a touch screen
// under 500px tall (a phone in landscape; lib/responsive). Unlike isMobileViewportSync() (a one-shot read for effect bodies),
// this re-renders the caller when the viewport crosses the breakpoint, so a
// desktop-only surface mounts / unmounts on resize. In a frame laid out by its width (live-embeds.md "Laid out by its
// frame") only the width counts (phoneMediaQuery).
export function useIsMobileViewport(): boolean {
  return useMediaQuery(phoneMediaQuery());
}

// Reactive "is this a phone held sideways?" (docs/specs/007-editor/editor-app.md "A phone held sideways"),
// for what is withheld there rather than folded: the CSS `landscape-phone:` variant hides, this removes.
export function useIsLandscapePhone(): boolean {
  return useMediaQuery(landscapePhoneMediaQuery());
}
