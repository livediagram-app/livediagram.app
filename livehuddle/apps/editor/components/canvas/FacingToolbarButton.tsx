'use client';

// The selection toolbar's Facing (docs/specs/009-elements/furniture-facing.md "A turn"): between Rotate Left and
// Rotate Right, a button showing the piece from above turned the way it faces; a press opens the facing dial
// (FacingDial), facing's one home (never a settings dialog's), so a piece is faced any way in one press and one pick (the owner, 2026-11-30).
import { useState } from 'react';
import type { ChairFacing } from '@livehuddle/document';
import { AnchoredPopover } from '@liveworkspace/workbench/components/primitives/AnchoredPopover';
import { HoverCard } from '@livehuddle/ui';
import { useSpace3DQuarter } from '@/components/canvas/space-3d/useSpace3DView';
import { FacingDial, facingWay, quartersBetween } from '@/components/palette/FacingDial';

const ANGLE = { Down: 0, Left: 90, Up: 180, Right: 270 } as const;

export function FacingToolbarButton({
  facing,
  onTurn,
}: {
  facing: ChairFacing;
  // Clockwise quarter turns, as Rotate Left and Rotate Right give.
  onTurn: (quarters: number) => void;
}) {
  const quarter = useSpace3DQuarter();
  // The button, held as state so the popover hangs from it without reading a ref while rendering.
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const way = facingWay(facing, quarter);
  return (
    <>
      <HoverCard title={`Faces ${way}`} description="Pick which way it faces.">
        <button
          ref={setButton}
          type="button"
          aria-label={`Facing: ${way}`}
          aria-expanded={open}
          aria-haspopup="dialog"
          data-dock-button=""
          onClick={() => setOpen((o) => !o)}
          className={`flex h-8 w-8 items-center justify-center rounded-md transition ${
            open
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
          }`}
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px] transition-transform duration-short ease-out motion-reduce:transition-none"
            style={{ transform: `rotate(${ANGLE[way]}deg)` }}
          >
            <rect
              x="5"
              y="4"
              width="14"
              height="13"
              rx="3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
            />
            <rect
              x="4"
              y="16"
              width="16"
              height="3.5"
              rx="1.75"
              className="fill-brand-600 dark:fill-brand-400"
            />
            <path d="M10 21 12 23.5 14 21Z" className="fill-brand-600 dark:fill-brand-400" />
          </svg>
        </button>
      </HoverCard>
      {open && button ? (
        <AnchoredPopover
          anchor={button}
          name="Facing"
          width={128}
          prefer="above"
          pointer
          onClose={() => setOpen(false)}
        >
          <div className="flex justify-center p-2">
            <FacingDial
              facing={facing}
              quarter={quarter}
              size="sm"
              onSetFacing={(to) => {
                const by = quartersBetween(facing, to, quarter);
                if (by) onTurn(by);
              }}
            />
          </div>
        </AnchoredPopover>
      ) : null}
    </>
  );
}
