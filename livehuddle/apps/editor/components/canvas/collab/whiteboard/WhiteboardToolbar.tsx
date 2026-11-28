'use client';

// The drawing view's toolbar (docs/specs/009-elements/whiteboard.md "The drawing view"; blueprint "Presentation and
// UX"): the four tools, the six inks, the three widths, Undo, an Editor's Clear and Download PNG, each a button with
// its tooltip and its pressed state. A Viewer's bar holds Download PNG alone.

import type { ReactNode } from 'react';
import { Glyph, Tooltip } from '@livehuddle/ui';
import {
  PEN_WIDTHS,
  WHITEBOARD_INK_HEX,
  WHITEBOARD_INK_LABELS,
  WHITEBOARD_INKS,
  type PenSize,
  type WhiteboardInk,
} from '@livehuddle/document';
import type { BoardTool } from './WhiteboardBoard';

const TOOLS: { id: BoardTool; label: string; glyph: ReactNode }[] = [
  { id: 'pen', label: 'Pen', glyph: <path d="M15 4l5 5-11 11H4v-5zM13 6l5 5" /> },
  {
    id: 'highlighter',
    label: 'Highlighter',
    glyph: <path d="M9 13l6-9 5 4-7 8zM9 13l-3 4 3 2 4-3M4 21h7" />,
  },
  { id: 'eraser', label: 'Eraser', glyph: <path d="M8 20h12M5 15l9-9 5 5-8 8H8z" /> },
  { id: 'text', label: 'Text', glyph: <path d="M5 6V4h14v2M12 4v16M9 20h6" /> },
];

const SIZE_LABELS = ['Fine', 'Medium', 'Bold'] as const;

const BUTTON =
  'flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent aria-pressed:bg-brand-50 aria-pressed:text-brand-700 aria-pressed:ring-1 aria-pressed:ring-brand-300 dark:text-slate-300 dark:hover:bg-slate-800 dark:aria-pressed:bg-brand-500/15 dark:aria-pressed:text-brand-300';
const GROUP =
  'flex items-center gap-0.5 rounded-lg border border-slate-200 p-0.5 dark:border-slate-700';

function Icon({ children }: { children: ReactNode }) {
  return (
    <Glyph size={16} units={24}>
      {children}
    </Glyph>
  );
}

export function WhiteboardToolbar({
  draws,
  tool,
  ink,
  size,
  canUndo,
  canClear,
  full,
  onTool,
  onInk,
  onSize,
  onUndo,
  onClear,
  onDownload,
}: {
  draws: boolean;
  tool: BoardTool;
  ink: WhiteboardInk;
  size: PenSize;
  canUndo: boolean;
  /** An Editor's, with marks to clear; absent for everyone else. */
  canClear?: boolean;
  full: boolean;
  onTool: (t: BoardTool) => void;
  onInk: (i: WhiteboardInk) => void;
  onSize: (s: PenSize) => void;
  onUndo: () => void;
  onClear?: () => void;
  onDownload: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Whiteboard tools">
      {draws ? (
        <>
          <div className={GROUP}>
            {TOOLS.map((t) => (
              <Tooltip key={t.id} label={t.label}>
                <button
                  type="button"
                  aria-label={t.label}
                  aria-pressed={tool === t.id}
                  data-board-tool={t.id}
                  disabled={full && t.id !== 'eraser'}
                  onClick={() => onTool(t.id)}
                  className={BUTTON}
                >
                  <Icon>{t.glyph}</Icon>
                </button>
              </Tooltip>
            ))}
          </div>
          <div className={GROUP}>
            {WHITEBOARD_INKS.map((i) => (
              <Tooltip key={i} label={WHITEBOARD_INK_LABELS[i]}>
                <button
                  type="button"
                  aria-label={WHITEBOARD_INK_LABELS[i]}
                  aria-pressed={ink === i}
                  data-board-ink={i}
                  onClick={() => onInk(i)}
                  className={BUTTON}
                >
                  <span
                    className="size-4 rounded-full ring-1 ring-black/10 dark:ring-white/50"
                    style={{ background: WHITEBOARD_INK_HEX[i] }}
                  />
                </button>
              </Tooltip>
            ))}
          </div>
          <div className={GROUP}>
            {PEN_WIDTHS.map((w, s) => (
              <Tooltip key={w} label={SIZE_LABELS[s]!}>
                <button
                  type="button"
                  aria-label={SIZE_LABELS[s]}
                  aria-pressed={size === s}
                  data-board-size={s}
                  onClick={() => onSize(s as PenSize)}
                  className={BUTTON}
                >
                  <span
                    className="rounded-full bg-current"
                    style={{ width: 3 + w * 1.2, height: 3 + w * 1.2 }}
                  />
                </button>
              </Tooltip>
            ))}
          </div>
          <div className={GROUP}>
            <Tooltip label="Undo Your Last Mark">
              <button
                type="button"
                aria-label="Undo"
                disabled={!canUndo}
                onClick={onUndo}
                className={BUTTON}
              >
                <Icon>
                  <path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
                </Icon>
              </button>
            </Tooltip>
            {onClear ? (
              <Tooltip label="Clear the Board for Everyone">
                <button
                  type="button"
                  aria-label="Clear"
                  disabled={!canClear}
                  onClick={onClear}
                  data-board-clear=""
                  className={BUTTON}
                >
                  <Icon>
                    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
                  </Icon>
                </button>
              </Tooltip>
            ) : null}
          </div>
        </>
      ) : null}
      <Tooltip label="Download PNG">
        <button
          type="button"
          aria-label="Download PNG"
          onClick={onDownload}
          data-board-download=""
          className={`${BUTTON} ml-auto`}
        >
          <Icon>
            <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          </Icon>
        </button>
      </Tooltip>
    </div>
  );
}
