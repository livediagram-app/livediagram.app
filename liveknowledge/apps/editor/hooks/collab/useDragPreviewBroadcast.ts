'use client';

// Our drag, live for collaborators (docs/specs/008-canvas/drag-preview.md "Live movement for
// collaborators"): while our preview lasts, its changed elements' geometry goes to the room as
// presence, at most every DRAG_PREVIEW_SEND_MS, then an end message. A gesture changing more than
// DRAG_PREVIEW_MAX_ELEMENTS elements sends nothing: collaborators see it on release. A preview held still is sent
// again every DRAG_PREVIEW_HOLD_MS, so it outlives a collaborator's PEER_PREVIEW_EXPIRY_MS (drag-preview.md).

import { useEffect, useEffectEvent, type RefObject } from 'react';
import type { Element } from '@liveknowledge/document';
import {
  DRAG_PREVIEW_ARROW_FIELDS,
  DRAG_PREVIEW_BOX_FIELDS,
  DRAG_PREVIEW_MAX_ELEMENTS,
  type DragPreviewPatch,
  type RoomOp,
  type RoomOutgoing,
} from '@liveknowledge/api-schema';
import {
  localPreview,
  localPreviewEnding,
  subscribeDragPreview,
  type DragOverlay,
} from '@/lib/drag-preview';

// The cursor's rate (docs/specs/015-api/api.md).
export const DRAG_PREVIEW_SEND_MS = 33;
// How often a preview held still is sent again (docs/specs/008-canvas/drag-preview.md): well inside a collaborator's PEER_PREVIEW_EXPIRY_MS (2 s), so
// a dragger who pauses mid-gesture never has their move snap back on everyone else's screen.
export const DRAG_PREVIEW_HOLD_MS = 1000;

function patchOf(el: Element): DragPreviewPatch {
  const fields: readonly string[] =
    el.type === 'arrow' ? DRAG_PREVIEW_ARROW_FIELDS : DRAG_PREVIEW_BOX_FIELDS;
  const source = el as unknown as Record<string, unknown>;
  const patch: Record<string, unknown> = { id: el.id };
  for (const k of fields) if (source[k] !== undefined) patch[k] = source[k];
  return patch as DragPreviewPatch;
}

export function useDragPreviewBroadcast(deps: {
  roomRef: RefObject<{ send: (msg: RoomOutgoing) => void } | null>;
  // The room is open for this document (hydrated, and shared or a team's).
  live: boolean;
  activeId: string;
}): void {
  const send = useEffectEvent((op: RoomOp) => {
    deps.roomRef.current?.send({ kind: 'op', op });
  });
  const { live, activeId } = deps;

  useEffect(() => {
    if (!live) return;
    let sentTab: string | null = null;
    let lastSent = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    // Sends the latest preview again while the dragger holds still.
    let hold: ReturnType<typeof setTimeout> | null = null;
    const stopHold = () => {
      if (hold) clearTimeout(hold);
      hold = null;
    };
    const sendNow = (overlay: DragOverlay) => {
      timer = null;
      lastSent = Date.now();
      stopHold();
      if (overlay.changed.size > DRAG_PREVIEW_MAX_ELEMENTS) return;
      sentTab = overlay.tabId;
      send({
        kind: 'drag-preview',
        tabId: overlay.tabId,
        patches: [...overlay.changed.values()].map(patchOf),
      });
      hold = setTimeout(() => {
        hold = null;
        const latest = localPreview();
        if (latest && latest.tabId === activeId && !timer) sendNow(latest);
      }, DRAG_PREVIEW_HOLD_MS);
    };
    const onChange = () => {
      const overlay = localPreview();
      if (!overlay || overlay.tabId !== activeId) {
        if (timer) clearTimeout(timer);
        timer = null;
        stopHold();
        if (sentTab)
          send({
            kind: 'drag-preview',
            tabId: sentTab,
            end: true,
            ...(localPreviewEnding() === 'landed' ? { landed: true as const } : {}),
          });
        sentTab = null;
        return;
      }
      if (timer) return;
      const wait = lastSent + DRAG_PREVIEW_SEND_MS - Date.now();
      if (wait <= 0) sendNow(overlay);
      else
        timer = setTimeout(() => {
          const latest = localPreview();
          if (latest && latest.tabId === activeId) sendNow(latest);
          else timer = null;
        }, wait);
    };
    const unsubscribe = subscribeDragPreview(onChange);
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
      stopHold();
      if (sentTab) send({ kind: 'drag-preview', tabId: sentTab, end: true });
    };
  }, [live, activeId]);
}
