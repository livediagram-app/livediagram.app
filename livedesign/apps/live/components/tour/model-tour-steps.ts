// The steps of Show Me on a 3D model page (docs/specs/032-model/model-pages.md "Working on a model page"), and the
// Pages tour's 3D Model track: the 3D tools, the viewport, the handles, plates and Export. Each step rings a real control
// of the page it was started on, which stays usable.
import type { PageTourApi, PageTourStep } from './page-tour-api';

const tool = (label: string) => () => `[aria-label="3D Tools"] button[aria-label^="${label}"]`;
const dock = (label: string) => () => `button[aria-label^="${label}"]`;

const SHAPES: PageTourStep = {
  id: 'shapes',
  title: 'Add Shapes',
  body: 'Boxes, cylinders, spheres and more land on the build plate. Text, Icons and Import turn words, icons and drawings into parts.',
  selector: tool('Basic'),
};

const VIEWPORT: PageTourStep = {
  id: 'viewport',
  title: 'Turn the View',
  body: 'Drag to slide the view, right-drag to turn it, scroll to zoom. Drag a part to slide it across the plate; F frames it.',
  selector: (api: PageTourApi) => `[data-model-page="${api.pageId}"]`,
};

const HOLES: PageTourStep = {
  id: 'holes',
  title: 'Solids and Holes',
  body: 'Add a ready-made hole from Holes, or select any part and press Hole (H) on the bar over it. Group it with a solid (⌘G): the hole is cut out of it.',
  selector: tool('Holes'),
};

const GIZMO: PageTourStep = {
  id: 'gizmo',
  title: 'Move, Turn and Size',
  body: 'Select a part: the bar over it picks its handles (W, E, R), and the Part panel takes exact millimetres.',
  selector: (api: PageTourApi) => `[data-model-page="${api.pageId}"]`,
};

const PLATES: PageTourStep = {
  id: 'plates',
  title: 'Plates',
  body: 'Too big for one print? Add plates and move parts between them; Export makes a file for each.',
  selector: dock('Plate'),
};

const OUTRO: PageTourStep = {
  id: 'outro',
  card: 'outro',
  title: 'That Is a 3D Model Page',
  body: 'Export saves a 3MF for Bambu Studio, OrcaSlicer or PrusaSlicer, or an STL for any slicer.',
};

export function modelTourSteps(): PageTourStep[] {
  return [SHAPES, VIEWPORT, HOLES, GIZMO, PLATES, OUTRO];
}
