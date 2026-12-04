'use client';

// The plate's own menu (docs/specs/032-model/model-pages.md "The build plate"): its button is printed on the plate
// before its name (the scene draws it, and says when it is clicked), so it lies with the plate whatever the camera
// does. Here: the menu that click opens, of the printers and the surfaces made for the chosen one by the names their
// makers sell them under, and an unseen button over the printed one for the keyboard, ringed when it has the focus.
// For someone who may edit; others read the name alone.
import { useLayoutEffect, useState } from 'react';
import {
  PLATES,
  SURFACES,
  plateOf,
  setPlate,
  setSurface,
  surfaceOf,
  type PlateId,
} from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { useModelUi } from '@/lib/model-editor/model-ui';
import { Heading, Item, ToolMenu } from './model-tool-parts';

type Spot = { x: number; y: number; size: number };

export function ModelPlateButton({
  model: view,
  onDrawn,
  plateSpot,
}: {
  model: ModelEditorView;
  onDrawn: (fn: () => void) => () => void;
  plateSpot: () => Spot | null;
}) {
  const ui = useModelUi();
  const [spot, setSpot] = useState<Spot | null>(null);
  useLayoutEffect(() => {
    const read = () => {
      const next = plateSpot();
      setSpot((s) =>
        s === next ||
        (s &&
          next &&
          Math.abs(s.x - next.x) < 0.5 &&
          Math.abs(s.y - next.y) < 0.5 &&
          Math.abs(s.size - next.size) < 0.5)
          ? s
          : next,
      );
    };
    read();
    return onDrawn(read);
  }, [onDrawn, plateSpot]);
  if (!view.canEdit || !spot) return null;
  const model = view.model ?? { parts: [] };
  const plate = model.plate ?? 'bambu';
  const surface = surfaceOf(model);
  const size = spot.size;
  return (
    <div
      className="pointer-events-none absolute"
      style={{ left: spot.x - size / 2, top: spot.y - size / 2 }}
      data-model-plate-button=""
    >
      <ToolMenu
        label="Build Plate"
        glyph={null}
        width={280}
        up
        openSignal={ui.menu?.name === 'plate' ? ui.menu.n : 0}
        trigger={({ ref, open, toggle }) => (
          // The pointer goes through to the printed button (the scene's); the keyboard lands here.
          <button
            ref={ref}
            type="button"
            aria-label="Build Plate"
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={toggle}
            style={{ width: size, height: size }}
            className="pointer-events-none block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          />
        )}
      >
        {(close) => (
          <>
            <Heading>Printer</Heading>
            {(Object.keys(PLATES) as PlateId[]).map((id) => (
              <Item
                key={id}
                name={PLATES[id].label}
                line={`${PLATES[id].width} x ${PLATES[id].depth} mm`}
                checked={plate === id}
                onPick={() => {
                  view.edit((m) => setPlate(m, id), 'ModelPlate');
                  close();
                }}
              />
            ))}
            <Heading>Surface</Heading>
            {plateOf(model).surfaces.map((id) => (
              <Item
                key={id}
                name={SURFACES[id].label}
                checked={surface === id}
                onPick={() => {
                  view.edit((m) => setSurface(m, id), 'ModelSurface');
                  close();
                }}
              />
            ))}
          </>
        )}
      </ToolMenu>
    </div>
  );
}
