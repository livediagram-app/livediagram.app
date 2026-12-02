'use client';

// The camera views beside the zoom (docs/specs/032-model/model-pages.md "The viewport"): on a model tab, a View button
// stands where Style stands on other tabs, a strip of its own in the bottom-right cluster, opening Home, Top, Front,
// Right and Fit Selection above it. For everyone who can see the model, Viewers too: looking round changes nothing.
import { HoverCard } from '@liveworkspace/ui';
import { ClusterStrip } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { CLUSTER_CONTROL_REST } from '@liveworkspace/workbench/components/canvas/cluster-strip';
import { useDockNames } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { modelUi, type CameraView } from '@/lib/model-editor/model-ui';
import { Heading, Item, ToolMenu } from './model-tool-parts';
import { ModelGlyphs } from './model-icons';
import { ModelEstimate } from './ModelEstimate';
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
  return (
    <ClusterStrip>
      {/* The print estimate, for everyone who can see the model: reading it changes nothing. */}
      {model?.hasModelPage ? <ModelEstimate model={model} /> : null}
      <ToolMenu
        label="View"
        glyph={null}
        width={200}
        up
        trigger={({ ref, open, toggle }) => (
          <HoverCard
            title="View"
            description="Look at the model from the front, top, side or home."
          >
            <button
              ref={ref}
              type="button"
              data-model-view=""
              aria-label="View"
              aria-haspopup="menu"
              aria-expanded={open}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={toggle}
              className={`flex h-11 items-center justify-center transition ${
                named ? 'gap-2 px-3.5 text-sm font-medium' : 'w-11'
              } ${CLUSTER_CONTROL_REST}`}
            >
              {ModelGlyphs.view()}
              {named ? <span aria-hidden>View</span> : null}
            </button>
          </HoverCard>
        )}
      >
        {(close) => (
          <>
            <Heading>Camera</Heading>
            {CAMERA_VIEWS.map((v) => (
              <Item
                key={v.id}
                name={v.name}
                shortcut={v.key}
                onPick={() => (modelUi.view(v.id), close())}
              />
            ))}
          </>
        )}
      </ToolMenu>
    </ClusterStrip>
  );
}
