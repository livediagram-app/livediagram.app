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
  line: 'Any icon from the library, stood up 5 mm, and logos from your pictures.',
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
      say: 'shows Image in Basic: a logo from your gallery, an upload or a search comes in as its shape.',
      run: async (r) => {
        await r.press(/^Basic/, PALETTE);
        await r.wait(500);
        await r.point(/^Image/);
        await r.wait(1400);
      },
    },
  ],
};

export const MODEL_TOPICS: readonly ModelTopic[] = [BASICS, KEYRING, ICONS];
