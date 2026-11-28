'use client';

// Enter or Space open the piece you stand at (docs/specs/009-elements/social-pieces.md "The panel", whiteboard.md "The
// face"), while nothing else holds the keyboard: the Arcade Machine's game, a Whiteboard's drawing view.

import { useEffect } from 'react';
import { claimAvatarKeys, type ClaimedKey } from '@livehuddle/avatar/key-claims';
import { walkInputBlocked } from '@livehuddle/avatar/walk-guard';
import { isEnterActivatedTarget, isTypingTarget } from '@liveworkspace/workbench/lib/typing-target';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';

const isOpenKey = (e: ClaimedKey) =>
  (e.key === 'Enter' || e.key === ' ') && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;

/** While `on`, Enter or Space call `open`, held from the walk (Space jumps) and the message box (Enter opens it). */
export function usePieceOpenKeys(on: boolean, open: () => void) {
  const openRef = useLatest(open);
  useEffect(() => {
    if (!on) return;
    const release = claimAvatarKeys(isOpenKey);
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isOpenKey(e) || e.repeat || e.defaultPrevented) return;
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
