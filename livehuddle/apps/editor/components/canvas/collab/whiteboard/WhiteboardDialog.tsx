'use client';

// A Whiteboard's drawing view (docs/specs/009-elements/whiteboard.md "The drawing view", "Share roles"; blueprint
// "Behaviour and state", "Presentation and UX"), loaded with lazy() from the face the first time a board opens: the
// board large with the tools for an Editor or a Participant, the board alone with Download PNG for a Viewer. Every
// mark is one delta (board-mark, board-erase, board-clear) signed with your key, which the room checks for a
// Participant; your pen and the stroke you are drawing go out as `board-ink`. Only this open view reads the editor's
// context, so the boards on the canvas never re-render with it.

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  boardFull,
  ERASE_BATCH_MAX,
  fitBoardStroke,
  marksNear,
  DEFAULT_INK,
  DEFAULT_PEN_SIZE,
  type ElementDelta,
  type PenSize,
  type ShapeElement,
  type WhiteboardInk,
  type WhiteboardMark,
} from '@livehuddle/document';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useOptionalEditorContext } from '@/app/document/[id]/EditorContext';
import { track } from '@/lib/telemetry';
import { createInkSender } from '@/lib/whiteboard/board-ink';
import { downloadBoardPng } from '@/lib/whiteboard/paint-board';
import { sendGameOp } from '@/lib/table-games/table-game-scene';
import { signingKeyOf } from '../useNoteSigner';
import { WhiteboardBoard, type BoardTool } from './WhiteboardBoard';
import { WhiteboardToolbar } from './WhiteboardToolbar';
import { usePeerInk } from './usePeerInk';
import { whiteboardHeroArt } from './whiteboard-hero-art';

/** The eraser's reach in board units: a finger's width. */
export const ERASER_R = 10;

export const FULL_LINE = 'The Board Is Full: Erase Something or Ask an Editor to Clear It';
export const VIEWER_LINE = 'Viewers Watch the Board';

const newMarkId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);

/** The subtitle: how many are drawing here, you among them. */
export function drawingLine(peersDrawing: number): string {
  return peersDrawing > 0 ? `${peersDrawing + 1} People Drawing` : 'Draw Together';
}

export default function WhiteboardDialog({
  element,
  onClose,
}: {
  element: ShapeElement;
  onClose: () => void;
}) {
  const titleId = useId();
  const editor = useOptionalEditorContext();
  const level = editor?.can.level ?? 'view';
  const draws = level === 'edit' || level === 'participate';
  const isEditor = level === 'edit';
  const myKey = signingKeyOf(editor);
  // The board's tab as the view opened: a stroke ended by leaving the tab still lands on its own board.
  const [tabId] = useState(() => editor?.activeTab?.id);
  const [tool, setTool] = useState<BoardTool>('pen');
  const [ink, setInk] = useState<WhiteboardInk>(DEFAULT_INK);
  const [size, setSize] = useState<PenSize>(DEFAULT_PEN_SIZE);
  // The marks this view placed, newest last: what Undo takes back.
  const [mine, setMine] = useState<string[]>([]);
  const drew = useRef(false);
  const erased = useRef(new Set<string>());
  const confirm = useConfirm();
  const peers = usePeerInk(element.id);
  const marks = element.whiteboardMarks;
  const full = boardFull(marks);
  const canDraw = draws && !!myKey && !!editor;

  const live = useLatest({ editor, tabId, marks, myKey, isEditor });
  const apply = (delta: ElementDelta) =>
    live.current.editor?.applyElementDelta(element.id, delta, live.current.tabId);

  const sender = useMemo(() => createInkSender(element.id, (op) => sendGameOp(op)), [element.id]);

  // Telemetry once per opening, on close, when you drew something (whiteboard.md "Telemetry").
  useEffect(
    () => () => {
      if (drew.current) track('Canvas', 'Used', 'Whiteboard');
    },
    [],
  );

  const place = (mark: WhiteboardMark) => {
    apply({ kind: 'board-mark', mark });
    drew.current = true;
    setMine((ids) => [...ids, mark.id]);
  };

  const onStroke = (t: 'pen' | 'highlighter', points: { x: number; y: number }[]) => {
    const key = live.current.myKey;
    if (!key || boardFull(live.current.marks)) return;
    const p = fitBoardStroke(points);
    if (p.length < 2) return;
    place({ id: newMarkId(), by: key, tool: t, ink, size, p });
  };

  const onLabel = (at: { x: number; y: number }, text: string) => {
    const key = live.current.myKey;
    if (!key || boardFull(live.current.marks)) return;
    place({
      id: newMarkId(),
      by: key,
      tool: 'text',
      ink,
      x: Math.round(at.x),
      y: Math.round(at.y),
      text,
    });
  };

  // The marks under the eraser that you may erase (yours; an Editor's, any) and that this drag has not sent yet.
  const onErase = (at: { x: number; y: number }) => {
    const { marks: now, myKey: key, isEditor: editorHere } = live.current;
    if (!now || !key) return;
    const byId = new Map(now.map((m) => [m.id, m]));
    const hits = marksNear(now, at, ERASER_R)
      .map((id) => byId.get(id)!)
      .filter((m) => (editorHere || m.by === key) && !erased.current.has(m.id))
      .slice(0, ERASE_BATCH_MAX);
    if (hits.length === 0) return;
    for (const m of hits) erased.current.add(m.id);
    apply({ kind: 'board-erase', marks: hits.map((m) => ({ id: m.id, by: m.by })) });
    drew.current = true;
  };

  const onPen = (
    at: { x: number; y: number } | null,
    down: boolean,
    point?: { x: number; y: number },
  ) => {
    if (!canDraw) return;
    if (!down) erased.current.clear();
    sender.move(
      { x: at ? Math.round(at.x) : -1, y: at ? Math.round(at.y) : -1, down, tool, ink, size },
      point,
    );
  };

  const present = new Set(marks?.map((m) => m.id));
  const undoable = mine.filter((id) => present.has(id));
  const undo = () => {
    const id = undoable.at(-1);
    const key = live.current.myKey;
    if (!id || !key) return;
    apply({ kind: 'board-erase', marks: [{ id, by: key }] });
    setMine((ids) => ids.filter((m) => m !== id));
  };

  const clear = async () => {
    const ok = await confirm({
      title: 'Clear the whiteboard?',
      message: "This can't be undone. The board empties for everyone in the Space.",
      confirmLabel: 'Clear Board',
    });
    if (!ok) return;
    apply({ kind: 'board-clear' });
    track('Element', 'Changed', 'Whiteboard');
  };

  const download = () => {
    track('Canvas', 'Used', 'WhiteboardExport');
    void downloadBoardPng(marks);
  };

  const peersDrawing = peers.filter((p) => p.x >= 0).length;

  return (
    <Dialog open onClose={onClose} titleId={titleId} size="3xl" initialFocus="container">
      {/* Kept here, so a press in the view never selects, drags or walks to the board behind it. */}
      <div
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && canDraw) {
            e.preventDefault();
            e.stopPropagation();
            undo();
          }
        }}
        data-whiteboard-dialog={element.id}
      >
        <HeroDialogHeader
          art={whiteboardHeroArt}
          titleId={titleId}
          title="Whiteboard"
          subtitle={drawingLine(peersDrawing)}
          onClose={onClose}
        />
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <WhiteboardToolbar
            draws={canDraw}
            tool={tool}
            ink={ink}
            size={size}
            canUndo={undoable.length > 0}
            canClear={(marks?.length ?? 0) > 0}
            full={full}
            onTool={setTool}
            onInk={(i) => {
              setInk(i);
              if (tool === 'eraser') setTool('pen');
            }}
            onSize={setSize}
            onUndo={undo}
            onClear={isEditor ? () => void clear() : undefined}
            onDownload={download}
          />
          <WhiteboardBoard
            marks={marks}
            tool={tool}
            ink={ink}
            size={size}
            drawing={canDraw && (!full || tool === 'eraser')}
            peers={peers}
            onStroke={onStroke}
            onErase={onErase}
            onLabel={onLabel}
            onPen={onPen}
          />
          {/* One line under the board, always there, so the view keeps its height. */}
          <p
            className="min-h-5 text-center text-xs text-slate-500 dark:text-slate-400"
            role="status"
          >
            {!canDraw ? VIEWER_LINE : full ? FULL_LINE : ''}
          </p>
        </div>
      </div>
    </Dialog>
  );
}
