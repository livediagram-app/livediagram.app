'use client';

// Snap beside the zoom (docs/specs/032-model/model-pages.md "The viewport"): the step moves, sizes and turns round to,
// a button left of View in the bottom-right cluster, opening the steps above it. A setting of the view, not something
// to add, so it left the palette. An Editor's alone: a Participant or a Viewer moves nothing.
import { useState } from 'react';
import { HoverCard } from '@liveworkspace/ui';
import { CLUSTER_CONTROL_REST } from '@liveworkspace/workbench/components/canvas/cluster-strip';
import { useDockNames } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { modelUi, SNAP_STEPS, useModelUi } from '@/lib/model-editor/model-ui';
import { Item } from './model-tool-parts';
import { ModelClusterPopover } from './ModelClusterPopover';
import { modelSnapHeroArt } from './model-hero-art';
import { ModelGlyphs } from './model-icons';

const stepName = (s: number) => (s ? `${s} mm` : 'Off');

export function ModelSnapButton() {
  const ui = useModelUi();
  // A phone's cluster stays one row under the tools row: the magnet alone there.
  const phone = useIsMobileViewport();
  const named = useDockNames() && !phone;
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const close = (focus: boolean) => {
    setOpen(false);
    if (focus) button?.focus();
  };
  return (
    <>
      <HoverCard
        title={`Snap: ${stepName(ui.snap)}`}
        description="The step parts move, size and turn by."
        disabled={open}
      >
        <button
          ref={setButton}
          type="button"
          data-model-snap=""
          aria-label={`Snap: ${stepName(ui.snap)}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setOpen((o) => !o)}
          className={`flex h-11 items-center justify-center border-l border-slate-100 transition dark:border-slate-800 ${
            named ? 'gap-2 px-3.5 text-sm font-medium' : 'w-11'
          } ${
            open
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100'
              : CLUSTER_CONTROL_REST
          }`}
        >
          {ModelGlyphs.snap()}
          {named ? <span aria-hidden>{stepName(ui.snap)}</span> : null}
        </button>
      </HoverCard>
      {open ? (
        <ModelClusterPopover
          anchor={button}
          anchorSelector="[data-model-snap]"
          art={modelSnapHeroArt}
          title="Snap"
          subtitle="The step parts move by"
          width={280}
          onClose={close}
        >
          <div role="menu" aria-label="Snap" className="flex flex-col">
            {SNAP_STEPS.map((s) => (
              <Item
                key={s}
                name={stepName(s)}
                checked={ui.snap === s}
                onPick={() => {
                  modelUi.setSnap(s);
                  close(false);
                }}
              />
            ))}
          </div>
        </ModelClusterPopover>
      ) : null}
    </>
  );
}
