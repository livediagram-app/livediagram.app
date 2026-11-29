'use client';

// Other people's pens on an open Whiteboard (docs/specs/009-elements/whiteboard.md "The drawing view"; blueprint
// "Behaviour and state"): each peer's last `board-ink` for this board, its stroke in progress grown while its pen is
// down and dropped when it lifts, named and coloured from the tab's people (the game scene's). Held in a ref and
// published to React at most once a frame; a peer silent for PEER_INK_STALE_MS is forgotten.

import { useEffect, useRef, useState } from 'react';
import type { BoardInkOp } from '@livehuddle/api-schema';
import type { PenSize, WhiteboardInk } from '@livehuddle/document';
import { onBoardInk } from '@/lib/whiteboard/board-ink';
import { tableGameScene } from '@/lib/table-games/table-game-scene';

/** How long a peer's pen stays shown after its last op. */
export const PEER_INK_STALE_MS = 4000;
/** The most points a peer's stroke in progress keeps on screen (its mark lands whole). */
const PEER_POINTS_MAX = 1200;

export type PeerInk = {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  tool: BoardInkOp['tool'];
  ink: WhiteboardInk;
  size: PenSize;
  points: { x: number; y: number }[];
  at: number;
};

/** One op folded into a peer's ink (pure, for the tests). */
export function foldPeerInk(
  prev: PeerInk | undefined,
  from: string,
  op: BoardInkOp,
  who: { name: string; color: string },
  now: number,
): PeerInk {
  const drawing = op.down && (op.tool === 'pen' || op.tool === 'highlighter');
  let points = drawing && prev && prev.tool === op.tool ? prev.points : [];
  if (drawing && op.pts) {
    points = points.slice();
    for (let i = 0; i + 1 < op.pts.length; i += 2)
      points.push({ x: op.pts[i]!, y: op.pts[i + 1]! });
    if (points.length > PEER_POINTS_MAX) points = points.slice(-PEER_POINTS_MAX);
  }
  return {
    id: from,
    ...who,
    x: op.x,
    y: op.y,
    tool: op.tool,
    ink: op.ink,
    size: op.size,
    points,
    at: now,
  };
}

function whoIs(id: string): { name: string; color: string } {
  const p = tableGameScene().sources.find((s) => s.id === id);
  return { name: p?.name ?? 'Someone', color: p?.color ?? '#64748b' };
}

export function usePeerInk(boardId: string): PeerInk[] {
  const peers = useRef(new Map<string, PeerInk>());
  const [shown, setShown] = useState<PeerInk[]>([]);
  useEffect(() => {
    let frame = 0;
    const publish = () => {
      frame = 0;
      setShown([...peers.current.values()]);
    };
    const later = () => {
      if (!frame) frame = requestAnimationFrame(publish);
    };
    const stop = onBoardInk((from, op) => {
      if (op.boardId !== boardId || op.tabId !== tableGameScene().tabId) return;
      peers.current.set(
        from,
        foldPeerInk(peers.current.get(from), from, op, whoIs(from), Date.now()),
      );
      later();
    });
    // Forget the quiet ones, once a second.
    const sweep = setInterval(() => {
      const now = Date.now();
      let gone = false;
      for (const [id, p] of peers.current)
        if (now - p.at > PEER_INK_STALE_MS) {
          peers.current.delete(id);
          gone = true;
        }
      if (gone) later();
    }, 1000);
    return () => {
      stop();
      clearInterval(sweep);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [boardId]);
  return shown;
}
