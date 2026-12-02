// 3D Watch It Built's topics (docs/specs/032-model/model-pages.md "Watch It Built"): each a short replay in chapters,
// in which Example presses the real 3D chrome on a copy of the model (model-replay), so a person sees each key feature
// done. Each chapter's `run` acts; its `say` is Example's one line while it plays.
import type { Model, Part } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi } from '@/lib/model-editor/model-ui';

export type Replay = {
  view: () => ModelEditorView;
  /** Moves Example to a control (found by its name) and presses it; false when it is not on screen. */
  press: (name: RegExp, within?: string) => Promise<boolean>;
  /** Moves Example to a control or a point without pressing. */
  point: (name: RegExp | { x: number; y: number }, within?: string) => Promise<void>;
  /** Types words into the search field named `name`. */
  type: (name: string, text: string) => Promise<void>;
  /** The middle of the 3D view, where an added part lands. */
  middle: () => { x: number; y: number };
  wait: (ms: number) => Promise<void>;
};

export type Chapter = {
  id: string;
  name: string;
  say: string;
  run: (r: Replay) => Promise<void>;
};

export type ModelTopic = {
  id: string;
  title: string;
  line: string;
  seconds: number;
  chapters: readonly Chapter[];
};

const PALETTE = '[aria-label="3D Tools"]';
const PART = '[aria-label="Part"]';
const BAR = '[aria-label="Selected parts"]';

const ids = (m: Model | null) => (m?.parts ?? []).map((p) => p.id);
const change = (r: Replay, fn: (p: Part) => Part, event: string) =>
  r.view().edit(
    (m) => ({
      ...m,
      parts: m.parts.map((p) => (modelUi.get().selection.includes(p.id) ? fn(p) : p)),
    }),
    event,
  );

// A category, then one of its parts.
async function add(r: Replay, category: RegExp, tile: RegExp): Promise<void> {
  await r.press(category, PALETTE);
  await r.wait(500);
  await r.press(tile);
  await r.wait(700);
}

// Opens the plate in view's Plates button, then a row in it.
async function plates(r: Replay, row: RegExp): Promise<void> {
  await r.press(/^Plate/);
  await r.wait(500);
  await r.press(row);
  await r.wait(600);
}

const BASICS: ModelTopic = {
  id: 'model-basics',
  title: 'The Basics',
  line: 'Add a part, size it, colour it and cut a hole through it.',
  seconds: 35,
  chapters: [
    {
      id: 'add',
      name: 'Add',
      say: 'picks a Box from Basic: it lands in the middle of the plate, selected.',
      run: async (r) => add(r, /^Basic/, /^Box\b/),
    },
    {
      id: 'size',
      name: 'Size',
      say: 'types exact millimetres in the Part panel: every size is real.',
      run: async (r) => {
        await r.point(/^Width/, PART);
        await r.wait(300);
        change(r, (p) => ({ ...p, size: [50, 30, 14] }), 'ModelSize');
        await r.wait(500);
        await r.point(/^Height/, PART);
        await r.wait(400);
      },
    },
    {
      id: 'colour',
      name: 'Colour',
      say: 'picks a filament colour, the one it prints in.',
      run: async (r) => {
        await r.point(/^Colour|Filament/i, PART);
        await r.wait(300);
        change(r, (p) => ({ ...p, colour: '#f97316' }), 'ModelColour');
        await r.wait(600);
      },
    },
    {
      id: 'hole',
      name: 'Hole',
      say: 'adds a Round Hole and groups it with the box: the hole cuts through.',
      run: async (r) => {
        await add(r, /^Holes/, /^Round Hole/);
        // Stood where it goes through: down through the box's middle.
        await r.wait(300);
        const box = r.view().model?.parts.find((p) => p.shape === 'box');
        if (box) change(r, (p) => ({ ...p, at: [box.at[0], box.at[1], box.at[2]] }), 'ModelMove');
        await r.wait(600);
        modelUi.select(r.view().focusId, ids(r.view().model));
        await r.wait(500);
        await r.press(/^Group/, BAR);
        await r.wait(500);
        // Nothing selected, so the cut shows without the handles over it.
        modelUi.select(r.view().focusId, []);
        await r.wait(900);
      },
    },
    {
      id: 'look',
      name: 'Look',
      say: 'looks from the top with View, then goes Home.',
      run: async (r) => {
        await r.press(/^View$/);
        await r.wait(400);
        await r.press(/^TopFrom above/);
        await r.wait(1100);
        await r.press(/^View$/);
        await r.wait(400);
        await r.press(/^HomeThe whole plate/);
        await r.wait(900);
      },
    },
  ],
};

const KEYRING: ModelTopic = {
  id: 'model-keyring',
  title: 'Make a Keyring',
  line: 'A ready-made key fob, your words on it, and the file for your slicer.',
  seconds: 20,
  chapters: [
    {
      id: 'fob',
      name: 'Pick',
      say: 'takes a Key Fob from Badges: a plate, its loop and words, grouped.',
      run: async (r) => add(r, /^Badges/, /^Key Fob/),
    },
    {
      id: 'words',
      name: 'Words',
      say: 'would type your own words in the Part panel’s Text, or double-click the words.',
      run: async (r) => {
        await r.point({ x: r.middle().x, y: r.middle().y });
        await r.wait(700);
        await r.point(/^Text$|^Name$/, PART);
        await r.wait(900);
      },
    },
    {
      id: 'export',
      name: 'Export',
      say: 'opens Export: a 3MF in its colours for Bambu Studio, or an STL.',
      run: async (r) => {
        await r.press(/^Export$/);
        await r.wait(1600);
        await r.press(/^Cancel$/);
        await r.wait(400);
      },
    },
  ],
};

const ICONS: ModelTopic = {
  id: 'model-icons',
  title: 'Icons in 3D',
  line: 'Any icon from the library, stood up 5 mm, and logos from your files.',
  seconds: 15,
  chapters: [
    {
      id: 'find',
      name: 'Find',
      say: 'opens Icons and searches for a rocket.',
      run: async (r) => {
        await r.press(/^Icons/, PALETTE);
        await r.wait(600);
        await r.type('Search icons', 'rocket');
        await r.wait(700);
      },
    },
    {
      id: 'add',
      name: 'Add',
      say: 'picks it: the icon becomes a part you can size, colour and group.',
      run: async (r) => {
        await r.press(/^Add Rocket/);
        await r.wait(1400);
      },
    },
    {
      id: 'logo',
      name: 'Logos',
      say: 'points at Import: a PNG with a see-through background comes in as its outline.',
      run: async (r) => {
        await r.point(/^Import$/);
        await r.wait(1400);
      },
    },
  ],
};

const PLATES: ModelTopic = {
  id: 'model-plates',
  title: 'Plates',
  line: 'Split a model over several plates and export each as its own file.',
  seconds: 25,
  chapters: [
    {
      id: 'first',
      name: 'Plate 1',
      say: 'puts a Box on the first plate.',
      run: async (r) => add(r, /^Basic/, /^Box\b/),
    },
    {
      id: 'add',
      name: 'Add Plate',
      say: 'adds a plate: it shows on its own, empty, ready for the next part.',
      run: async (r) => {
        await plates(r, /^Add Plate/);
        await add(r, /^Basic/, /^Cylinder\b/);
      },
    },
    {
      id: 'switch',
      name: 'Switch',
      say: 'goes back to Plate 1 from the Plates button.',
      run: async (r) => plates(r, /^Plate 1\d+ parts?$/),
    },
    {
      id: 'export',
      name: 'Export',
      say: 'exports Every Plate: a file for each, to print one after the other.',
      run: async (r) => {
        await r.press(/^Export$/);
        await r.wait(800);
        await r.press(/^Every Plate/);
        await r.wait(1300);
        await r.press(/^Cancel$/);
        await r.wait(400);
      },
    },
  ],
};

export const MODEL_TOPICS: readonly ModelTopic[] = [BASICS, KEYRING, ICONS, PLATES];
