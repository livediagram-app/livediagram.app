'use client';

// Whether this Space is a call about an item (docs/specs/012-collaboration/calls-from-items.md "In the call"): read once
// when the Space opens in the cloud, again after a summary is sent or End Call, and again whenever the room says the
// Space's call changed (a `source-changed` frame with `calls` naming this Space: a call marked, ended or taken over,
// Work Tracker 1544). A Space that is no call answers null and costs that one read. Each call, once a session, says
// what it is about and that it isn't recorded (livehuddle records nothing).
import { useCallback, useEffect, useState } from 'react';
import type { ShareAccess, SpaceCall } from '@liveworkspace/index-client';
import { onSourceChanged } from '@liveworkspace/workbench/components/sheet-links/sheet-link-signal';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useToast } from '@/hooks/ui/useToast';

type Reader = Pick<typeof indexClient, 'spaceCall'>;

const noticeKey = (callId: string) => `lh-call-notice:${callId}`;

/** Whether this session already said this call's notice, remembering it now if not. Per call, so a later call in the
 *  same Space says its own item. */
export function firstNotice(callId: string): boolean {
  try {
    if (sessionStorage.getItem(noticeKey(callId))) return false;
    sessionStorage.setItem(noticeKey(callId), '1');
  } catch {
    // No session storage (a private window's limits): say it each open.
  }
  return true;
}

/** The notice: "This call is about Retro. It isn't recorded." */
export const callNotice = (call: Pick<SpaceCall, 'item'>): string =>
  `This call is about ${call.item.title || 'an item'}. It isn’t recorded.`;

export function useSpaceCall(
  spaceId: string | null,
  share: ShareAccess | null,
  reader: Reader = indexClient,
): { call: SpaceCall | null; reread: () => void } {
  // The answer, kept with the Space it is for, so another Space (or none) shows nothing until its own read lands.
  const [read, setRead] = useState<{ spaceId: string; call: SpaceCall | null } | null>(null);
  const [round, setRound] = useState(0);
  const toast = useToast();
  const code = share?.code ?? null;

  useEffect(() => {
    if (!spaceId) return;
    const abort = new AbortController();
    reader
      .spaceCall(spaceId, { share: code ? { code } : null, signal: abort.signal })
      .then(({ call }) => {
        if (abort.signal.aborted) return;
        setRead({ spaceId, call });
        if (call && firstNotice(call.id)) toast.info(callNotice(call));
      })
      .catch(() => {
        // Offline or refused: no call card; the Space works as ever.
      });
    return () => abort.abort();
  }, [spaceId, code, reader, round, toast]);

  const reread = useCallback(() => setRound((n) => n + 1), []);

  // The room's word that this Space's call changed.
  useEffect(() => {
    if (!spaceId) return;
    return onSourceChanged((signal) => {
      if (signal.calls && signal.itemId === spaceId) reread();
    });
  }, [spaceId, reread]);
  return { call: spaceId && read?.spaceId === spaceId ? read.call : null, reread };
}
