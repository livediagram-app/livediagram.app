'use client';

// The camera views beside the zoom (docs/specs/032-model/model-pages.md "The viewport"): on a model tab, a View button
// stands where Style stands on other tabs, a strip of its own in the bottom-right cluster, opening Home, Top, Front,
// Right and Fit Selection above it; the print estimate and Snap (ModelSnapButton) stand left of it. For everyone who can see the model, Viewers too: looking round changes nothing.
import { HoverCard } from '@liveworkspace/ui';
import { ClusterStrip } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { CLUSTER_CONTROL_REST } from '@liveworkspace/workbench/components/canvas/cluster-strip';
import { useDockNames } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { modelUi, type CameraView } from '@/lib/model-editor/model-ui';
import { useState } from 'react';
import { Item } from './model-tool-parts';
import { ModelClusterPopover } from './ModelClusterPopover';
import { modelViewHeroArt } from './model-hero-art';
import { ModelGlyphs } from './model-icons';
import { ModelEstimate } from './ModelEstimate';
import { ModelSnapButton } from './ModelSnapButton';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';

export const CAMERA_VIEWS: { id: CameraView; name: string; key?: string }[] = [
  { id: 'home', name: 'Home' },
  { id: 'top', name: 'Top' },
  { id: 'front', name: 'Front' },
  { id: 'right', name: 'Right' },
  { id: 'fit', name: 'Fit Selection', key: 'F' },
];

export function ModelViewStrip({ model }: { model?: ModelEditorView | null }) {
  const named = useDockNames();
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const close = (focus: boolean) => {
    setOpen(false);
    if (focus) button?.focus();
  };
  return (
    <ClusterStrip>
      {/* The print estimate, for everyone who can see the model: reading it changes nothing. */}
      {model?.hasModelPage ? <ModelEstimate model={model} /> : null}
      {/* Snap, left of View: an Editor's alone. */}
      {model?.hasModelPage && model.canEdit ? <ModelSnapButton /> : null}
      <HoverCard
        title="View"
        description="Look at the model from the front, top, side or home."
        disabled={open}
      >
        <button
          ref={setButton}
          type="button"
          data-model-view=""
          aria-label="View"
          aria-haspopup="dialog"
          aria-expanded={open}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setOpen((o) => !o)}
          className={`flex h-11 items-center justify-center transition ${
            model?.hasModelPage ? 'border-l border-slate-100 dark:border-slate-800' : ''
          } ${named ? 'gap-2 px-3.5 text-sm font-medium' : 'w-11'} ${
            open
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100'
              : CLUSTER_CONTROL_REST
          }`}
        >
          {ModelGlyphs.view()}
          {named ? <span aria-hidden>View</span> : null}
        </button>
      </HoverCard>
      {open ? (
        <ModelClusterPopover
          anchor={button}
          anchorSelector="[data-model-view]"
          art={modelViewHeroArt}
          title="View"
          subtitle="See it from another side"
          width={280}
          onClose={close}
        >
          <div role="menu" aria-label="Camera" className="flex flex-col">
            {CAMERA_VIEWS.map((v) => (
              <Item
                key={v.id}
                name={v.name}
                shortcut={v.key}
                onPick={() => {
                  modelUi.view(v.id);
                  close(false);
                }}
              />
            ))}
          </div>
        </ModelClusterPopover>
      ) : null}
    </ClusterStrip>
  );
}
