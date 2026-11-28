'use client';

// The Floor dialog (docs/specs/011-theme/floors.md "The Floor picker"; blueprint:
// docs/specs/011-theme/blueprints/floor-picker.md): every floor as a picture tile, the tab's own ringed. A pick applies
// at once to the whole tab's base (one undo step, sent to the room) and the dialog stays open. Loaded on its first
// open (FloorButton), and only ever mounted for an Editor.
import { useId } from 'react';
import type { FloorPattern } from '@livehuddle/document';
import { HoverCard } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { PATTERNS } from '@/components/palette/palette-patterns';
import { isDarkCanvas } from '@/lib/floor-tiles';
import { floorPickChanges } from '@/lib/floor-preview';
import { floorHeroArt } from './FloorHeroArt';
import { FloorPreview } from './FloorPreview';

export type FloorChoice = FloorPattern | 'blank';

export function FloorDialog({
  current,
  canvasColour,
  onPick,
  onClose,
}: {
  // The floor the tab wears; null when it wears no floor of the list (a seasonal look's motif).
  current: FloorChoice | null;
  // The tab's canvas colour as this viewer sees it: it decides the floor's half and is what None shows.
  canvasColour: string;
  onPick: (floor: FloorChoice) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const dark = isDarkCanvas(canvasColour);
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="3xl">
      <HeroDialogHeader
        art={floorHeroArt}
        titleId={titleId}
        title="Floor"
        subtitle="What the whole Space stands on, in Edit and in Walk."
        onClose={onClose}
      />
      <div className="max-h-[60vh] overflow-y-auto p-4 sm:p-5">
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5" aria-label="Floors">
          {PATTERNS.map((p) => {
            const picked = current === p.id;
            return (
              <li key={p.id}>
                <HoverCard block title={p.label} description={p.description}>
                  <button
                    type="button"
                    aria-pressed={picked}
                    aria-label={p.label}
                    data-floor-choice={p.id}
                    onClick={() => {
                      if (floorPickChanges(current, p.id)) onPick(p.id);
                    }}
                    className={`flex w-full cursor-pointer flex-col gap-1.5 rounded-xl border p-1.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      picked
                        ? 'border-brand-500 ring-2 ring-brand-500 dark:border-brand-400 dark:ring-brand-400'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <FloorPreview floor={p.id} dark={dark} canvasColour={canvasColour} />
                    <span
                      className={`truncate px-0.5 text-xs font-medium ${
                        picked
                          ? 'text-brand-700 dark:text-brand-300'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {p.label}
                    </span>
                  </button>
                </HoverCard>
              </li>
            );
          })}
        </ul>
      </div>
    </Dialog>
  );
}
