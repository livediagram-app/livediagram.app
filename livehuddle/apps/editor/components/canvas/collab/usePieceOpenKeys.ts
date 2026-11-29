'use client';

// Enter or Space open the piece you stand at (docs/specs/009-elements/social-pieces.md "The panel", "The game panel"):
// the Arcade Machine's Moon Mail, the Ping-Pong Table's game panel and a Whiteboard's drawing view (whiteboard.md "The
// face"), while its bubble shows and nothing else holds the keyboard (a field, a dialog, a focused button,
// walkInputBlocked).

import { useEffect } from 'react';
import { claimAvatarKeys, type ClaimedKey } from '@livehuddle/avatar/key-claims';
import { walkInputBlocked } from '@livehuddle/avatar/walk-guard';
import { isEnterActivatedTarget, isTypingTarget } from '@liveworkspace/workbench/lib/typing-target';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';

export const isPieceOpenKey = (e: ClaimedKey) =>
  (e.key === 'Enter' || e.key === ' ') && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;

/** While `on`, plain Enter and Space are the piece's: they call `open` and neither jump nor open the message box. */
export function usePieceOpenKeys(on: boolean, open: () => void): void {
  const openRef = useLatest(open);
  useEffect(() => {
    if (!on) return;
    // Held from the walk (Space jumps) and the message box (Enter opens it) for as long as the bubble shows.
    const release = claimAvatarKeys(isPieceOpenKey);
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isPieceOpenKey(e) || e.repeat || e.defaultPrevented) return;
      if (isTypingTarget(e.target) || isEnterActivatedTarget(e.target) || walkInputBlocked())
        return;
      // The press is the piece's: kept from the canvas's held-Space pan, which would otherwise take Space first.
      e.preventDefault();
      e.stopPropagation();
      openRef.current();
    };
    // In the capture phase, ahead of the canvas's own document listeners (the held-Space pan claims Space there).
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      release();
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [on, openRef]);
}
