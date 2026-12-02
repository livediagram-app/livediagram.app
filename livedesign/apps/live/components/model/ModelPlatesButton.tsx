'use client';

// Plates (docs/specs/032-model/model-pages.md "Plates"): a button first in the bottom-right cluster, naming the plate in
// view, opening the plates above it: each plate a full-width row (its parts counted) to show it; for an Editor, Add
// Plate, the selection moved to another plate, and Remove Plate for an empty one.
import { useState } from 'react';
import { ClusterPopoverSegment } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import {
  addPlate,
  movePartsToPlate,
  platePartCounts,
  platesOf,
  removePlate,
  MODEL_MAX_PLATES,
} from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi, selectionOn, useModelUi } from '@/lib/model-editor/model-ui';
import { ModelClusterPopover } from './ModelClusterPopover';
import { modelPlatesHeroArt } from './model-hero-art';
import { ModelGlyphs } from './model-icons';
import { Heading, Item } from './model-tool-parts';

const parts = (n: number) => (n === 1 ? '1 part' : `${n} parts`);

export function ModelPlatesButton({ model: view }: { model: ModelEditorView }) {
  const ui = useModelUi();
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const close = (focus: boolean) => {
    setOpen(false);
    if (focus) button?.focus();
  };
  const whole = view.whole;
  if (!whole || !view.focusId) return null;
  const count = platesOf(whole);
  // One plate and nobody to add another: nothing to show.
  if (count === 1 && !view.canEdit) return null;
  const pageId = view.focusId;
  const counts = platePartCounts(whole);
  const selected = selectionOn(ui, pageId);
  const show = (n: number) => {
    modelUi.showPlate(pageId, n);
    close(false);
  };
  const label = count > 1 ? `Plate ${view.plate} of ${count}` : 'Plate 1';
  return (
    <>
      <ClusterPopoverSegment
        buttonRef={setButton}
        label={label}
        hoverTitle={label}
        hoverDescription="Split the model over several plates, to print each on its own."
        icon={ModelGlyphs.plates()}
        name={count > 1 ? `${view.plate}/${count}` : 'Plate'}
        divided={false}
        popoverOpen={open}
        onTogglePopover={() => setOpen((o) => !o)}
      />
      {open ? (
        <ModelClusterPopover
          anchor={button}
          art={modelPlatesHeroArt}
          title="Plates"
          subtitle="Print the model in parts"
          width={300}
          onClose={close}
        >
          <div role="menu" aria-label="Plates" className="-m-1 flex flex-col">
            {counts.map((n, i) => (
              <Item
                key={i}
                name={`Plate ${i + 1}`}
                line={parts(n)}
                checked={view.plate === i + 1}
                onPick={() => show(i + 1)}
              />
            ))}
            {view.canEdit ? (
              <>
                <Item
                  glyph={ModelGlyphs.plates()}
                  name="Add Plate"
                  line={
                    count >= MODEL_MAX_PLATES
                      ? `${MODEL_MAX_PLATES} plates at most`
                      : 'An empty plate after the last, shown at once'
                  }
                  disabled={count >= MODEL_MAX_PLATES}
                  onPick={() => {
                    view.editWhole(addPlate, 'ModelAddPlate');
                    show(count + 1);
                  }}
                />
                {selected.length && count > 1 ? (
                  <>
                    <Heading>Move Selected Parts</Heading>
                    {counts.map((_, i) =>
                      i + 1 === view.plate ? null : (
                        <Item
                          key={`to-${i}`}
                          name={`To Plate ${i + 1}`}
                          line="They stand there as they stand here"
                          onPick={() => {
                            view.editWhole(
                              (m) => movePartsToPlate(m, selected, i + 1),
                              'ModelMoveToPlate',
                            );
                            show(i + 1);
                          }}
                        />
                      ),
                    )}
                  </>
                ) : null}
                {count > 1 ? (
                  <Item
                    glyph={ModelGlyphs.trash()}
                    name={`Remove Plate ${view.plate}`}
                    line={
                      counts[view.plate - 1]
                        ? 'Move or delete its parts first'
                        : 'The plates after it move up one'
                    }
                    disabled={!!counts[view.plate - 1]}
                    onPick={() => {
                      view.editWhole((m) => removePlate(m, view.plate), 'ModelRemovePlate');
                      show(Math.max(1, view.plate - 1));
                    }}
                  />
                ) : null}
              </>
            ) : null}
          </div>
        </ModelClusterPopover>
      ) : null}
    </>
  );
}
