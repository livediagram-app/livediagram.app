// Opening walking (docs/specs/008-canvas/avatar-mode.md "Opening walking"): the first time a tab that offers the walk
// is shown with its elements in a visit, the editor enters Avatar mode, for every role. Once per tab per visit, so
// leaving the mode is yours to keep, through a reload too: a tab you left walking for Edit stays in Edit for the rest of
// the browser tab's session (sessionStorage). Its own slice, composed into useEditorState.
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Element } from '@livehuddle/document';
import { walkEntrance, type WalkInButton } from '@/lib/walk-entrance';

// The Walk In button the canvas starts the character below, with a sequence number so the same button asked for twice
// is still a fresh request. A pad needs none: the walk's own entry starts it on the pad.
export type WalkIn = { button: WalkInButton; seq: number };

export function useOpenWalking({
  enabled,
  tabId,
  elements,
  loaded,
  walking,
  openWalking,
}: {
  // Off in an embed (it opens on Hand, with no palette to leave the mode by).
  enabled: boolean;
  tabId: string;
  elements: Element[];
  // The tab's content has arrived: a tab is judged once, then, never while it is still on its way.
  loaded: boolean;
  walking: boolean;
  openWalking: () => void;
}) {
  // The tabs judged this visit. A ref, not state: judging one changes nothing on screen by itself.
  const judged = useRef(new Set<string>());
  const seq = useRef(0);
  const [walkIn, setWalkIn] = useState<WalkIn | null>(null);
  const judge = useEffectEvent(() => {
    judged.current.add(tabId);
    if (walking || leftWalking(tabId)) return;
    const entrance = walkEntrance(elements);
    if (!entrance) return;
    if (entrance.kind === 'button') {
      seq.current += 1;
      setWalkIn({ button: entrance.button, seq: seq.current });
    }
    openWalking();
  });
  // Runs as the tab's elements change, but past the first judgement it is one set lookup: an edit never re-checks.
  useEffect(() => {
    if (!enabled || !loaded || judged.current.has(tabId)) return;
    judge();
  }, [enabled, loaded, tabId, elements]);
  // Leaving the mode on a tab is remembered for the browser tab's session, so a reload mid-edit keeps you editing (QA
  // 2026-11-29: every reload while building put the editor back in Walk).
  const wasWalking = useRef(walking);
  // Walking on the tab again takes the mark off, so a reload after going back to Walk opens walking (QA 2026-11-30: a
  // reload after Edit and back opened in Edit).
  useEffect(() => {
    if (wasWalking.current && !walking && enabled) rememberLeftWalking(tabId);
    else if (walking && enabled) forgetLeftWalking(tabId);
    wasWalking.current = walking;
  }, [walking, enabled, tabId]);
  // A template this person landed on an empty tab (the start screen) is the tab's first content, so it is judged
  // afresh: a Spaces template opens walking as it lands.
  const rejudge = useCallback((id: string) => {
    judged.current.delete(id);
  }, []);
  return { walkIn, rejudge };
}

const LEFT_KEY = 'livehuddle:v1:left-walk:';

/** This browser tab left walking on `tabId` this session. Storage can be blocked: then a reload opens walking. */
function leftWalking(tabId: string): boolean {
  try {
    return sessionStorage.getItem(LEFT_KEY + tabId) !== null;
  } catch {
    return false;
  }
}

function rememberLeftWalking(tabId: string): void {
  try {
    sessionStorage.setItem(LEFT_KEY + tabId, '1');
  } catch {
    // Blocked storage: the next visit opens walking, as it always did.
  }
}

function forgetLeftWalking(tabId: string): void {
  try {
    sessionStorage.removeItem(LEFT_KEY + tabId);
  } catch {
    // Blocked storage holds no mark to take off.
  }
}
