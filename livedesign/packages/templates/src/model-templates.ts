// The 3D Printing templates (docs/specs/032-model/model-pages.md "Templates"): everyday things to print, each one model
// page already built from the 3D palette's parts, sized for a 0.4 mm nozzle and grouped where holes cut. Text parts
// carry their words without their letters' outlines; the editor draws those as it opens the page (as it does for an
// agent's text), so these stay plain data.
import { pagesOf, withModel, withPageKindChosen, type Model, type Tab } from '@livedesign/design';
import type { TemplateKind } from './templates';

type Part = Model['parts'][number];
type Vec3 = [number, number, number];

export const MODEL_TEMPLATE_KINDS = [
  'model-keyring',
  'model-door-sign',
  'model-coaster',
  'model-phone-stand',
  'model-cable-tidy',
  'model-wall-hook',
  'model-pen-pot',
  'model-plant-label',
] as const satisfies readonly TemplateKind[];

export type ModelTemplateKind = (typeof MODEL_TEMPLATE_KINDS)[number];

export const isModelTemplate = (kind: TemplateKind): kind is ModelTemplateKind =>
  (MODEL_TEMPLATE_KINDS as readonly TemplateKind[]).includes(kind);

const WHITE = '#f4f4f5';
const BLACK = '#27272a';
const GREY = '#9ca3af';
const BLUE = '#3b82f6';
const GREEN = '#22c55e';
const ORANGE = '#f97316';
const PURPLE = '#8b5cf6';
const BROWN = '#a16207';

const part = (
  id: string,
  shape: Part['shape'],
  size: Vec3,
  at: Vec3,
  colour: string,
  more: Partial<Part> = {},
): Part => ({ id, shape, size, at, colour, ...more });
const hole = (id: string, shape: Part['shape'], size: Vec3, at: Vec3, more: Partial<Part> = {}) =>
  part(id, shape, size, at, GREY, { hole: true, ...more });
// Raised words, 1.2 mm proud of what they stand on (as Optimise Model leaves them).
const words = (
  id: string,
  text: string,
  size: [number, number],
  at: Vec3,
  colour: string,
  more: Partial<Part> = {},
) => part(id, 'text', [size[0], size[1], 1.2], at, colour, { text, ...more });

// Each template's parts, laid out on the plate about its centre.
const PARTS: Record<ModelTemplateKind, Part[]> = {
  // A name on a rounded tag with a hole for the ring.
  'model-keyring': [
    part('tag', 'box', [56, 20, 3], [0, 0, 0], BLUE, { radius: 5, name: 'Tag', group: 'keyring' }),
    hole('ring', 'cylinder', [5, 5, 5], [-22, 0, -1], { name: 'Ring Hole', group: 'keyring' }),
    words('name', 'Name', [36, 11], [5, 0, 3], WHITE, { group: 'keyring' }),
  ],
  // A sign for a door, with two countersunk screw holes.
  'model-door-sign': [
    part('plate', 'box', [140, 40, 3], [0, 0, 0], BLACK, {
      radius: 5,
      name: 'Plate',
      group: 'sign',
    }),
    words('title', 'Meeting Room', [104, 13], [0, 0, 3], WHITE, { group: 'sign' }),
    hole('screw-l', 'cylinder', [3.4, 3.4, 5], [-62, 0, -1], { group: 'sign' }),
    hole('sink-l', 'cone', [6.5, 6.5, 1.8], [-62, 0, 1.2], {
      top: 0.52,
      turn: [180, 0, 0],
      group: 'sign',
    }),
    hole('screw-r', 'cylinder', [3.4, 3.4, 5], [62, 0, -1], { group: 'sign' }),
    hole('sink-r', 'cone', [6.5, 6.5, 1.8], [62, 0, 1.2], {
      top: 0.52,
      turn: [180, 0, 0],
      group: 'sign',
    }),
  ],
  // A round coaster with a raised rim and a star.
  'model-coaster': [
    part('base', 'cylinder', [95, 95, 3], [0, 0, 0], ORANGE, { name: 'Base' }),
    part('rim', 'tube', [95, 95, 5], [0, 0, 0], ORANGE, { wall: 3, name: 'Rim' }),
    words('word', 'Cheers', [50, 15], [0, 0, 3], WHITE),
  ],
  // A stand that holds a phone upright: a base, a ramp to lean it on and a lip to stop it sliding.
  'model-phone-stand': [
    part('base', 'box', [80, 80, 4], [0, 0, 0], BLACK, { radius: 3, name: 'Base' }),
    part('rest', 'wedge', [46, 80, 70], [-17, 0, 4], BLACK, { name: 'Back Rest' }),
    part('lip', 'box', [6, 80, 14], [37, 0, 0], BLACK, { radius: 1, name: 'Lip', group: 'lip' }),
    hole('cable', 'box', [14, 10, 12], [37, 0, 4], { radius: 2, name: 'Cable Gap', group: 'lip' }),
  ],
  // A block on the desk that holds three cables in grooves, with a screw tab at each end.
  'model-cable-tidy': [
    part('block', 'box', [60, 16, 14], [0, 0, 0], GREY, {
      radius: 2,
      name: 'Block',
      group: 'tidy',
    }),
    hole('groove-1', 'box', [6, 18, 9], [-18, 0, 6], { radius: 3, group: 'tidy' }),
    hole('groove-2', 'box', [6, 18, 9], [0, 0, 6], { radius: 3, group: 'tidy' }),
    hole('groove-3', 'box', [6, 18, 9], [18, 0, 6], { radius: 3, group: 'tidy' }),
    part('tab-l', 'box', [16, 16, 3], [-38, 0, 0], GREY, { radius: 3, group: 'tidy' }),
    hole('screw-l', 'cylinder', [3.4, 3.4, 5], [-40, 0, -1], { group: 'tidy' }),
    part('tab-r', 'box', [16, 16, 3], [38, 0, 0], GREY, { radius: 3, group: 'tidy' }),
    hole('screw-r', 'cylinder', [3.4, 3.4, 5], [40, 0, -1], { group: 'tidy' }),
  ],
  // A coat hook, printed on its side (the strongest way for a hook): a back bar with two screw holes through it, an
  // arm and an upturned tip.
  'model-wall-hook': [
    part('back', 'box', [8, 70, 14], [-20, 5, 0], BLUE, { radius: 1, name: 'Back', group: 'hook' }),
    part('arm', 'box', [40, 8, 14], [-4, -26, 0], BLUE, { radius: 1, name: 'Arm', group: 'hook' }),
    part('tip', 'box', [8, 20, 14], [12, -20, 0], BLUE, { radius: 1, name: 'Tip', group: 'hook' }),
    hole('screw-top', 'cylinder', [4, 4, 12], [-20, 30, 1], { turn: [0, 90, 0], group: 'hook' }),
    hole('screw-mid', 'cylinder', [4, 4, 12], [-20, 5, 1], { turn: [0, 90, 0], group: 'hook' }),
  ],
  // A six-sided pot for pens, its walls 2.4 mm and its floor 2.4 mm.
  'model-pen-pot': [
    part('pot', 'cylinder', [72, 72, 95], [0, 0, 0], PURPLE, {
      sides: 6,
      name: 'Pot',
      group: 'pot',
    }),
    hole('inside', 'cylinder', [66, 66, 95], [0, 0, 2.4], {
      sides: 6,
      name: 'Inside',
      group: 'pot',
    }),
  ],
  // A label to stand in a plant pot: a tag with the plant's name and a rounded stake.
  'model-plant-label': [
    part('tag', 'box', [56, 22, 2.4], [0, 20, 0], GREEN, {
      radius: 4,
      name: 'Tag',
      group: 'label',
    }),
    part('stake', 'box', [10, 76, 2.4], [0, -27, 0], GREEN, {
      radius: 4,
      name: 'Stake',
      group: 'label',
    }),
    words('plant', 'Basil', [36, 12], [0, 20, 2.4], BROWN, { group: 'label' }),
  ],
};

/** A template's parts (fresh copies), for the template and its tests. */
export const modelTemplateParts = (kind: ModelTemplateKind): Part[] =>
  PARTS[kind].map((p) => structuredClone(p));

/** A 3D Printing template's tab data: its one model page, chosen, with the model built on it. Undefined for any other
 *  template. */
export function modelTemplateOverrides(kind: TemplateKind): Partial<Tab> | undefined {
  if (!isModelTemplate(kind)) return undefined;
  const unchosen = { elements: [], pages: pagesOf(undefined) };
  const pageId = unchosen.pages[0]!.id;
  const chosen = withPageKindChosen(unchosen, pageId, 'model')!;
  const tab: { pages: Tab['pages']; models?: Tab['models'] } = withModel(
    { pages: chosen.pages, models: {} },
    pageId,
    { parts: modelTemplateParts(kind) },
  );
  return { opensIn: 'pages', pages: tab.pages, models: tab.models };
}
