// The Lean Canvas (docs/specs/008-canvas/canvas-and-palette.md "Templates"): Ash Maurya's one-page startup plan,
// the Business Model Canvas's sibling. It is drawn in the same grammar (tinted containers, a deep-hue header and
// glyph, a numbered fill-order chip on each block's corner, sticky notes in the block's hue, a key on the title row)
// and with the same hues (AREAS), so the two read as one family. It is clearly itself in three ways: the blocks are
// coloured by Maurya's own split, Product on the left, Market on the right and the promise between them; every block
// carries a prompt under its header; and the three tall blocks end in their companion box (Existing Alternatives,
// High-Level Concept, Early Adopters) under a divider.
//
// Pure: takes a centre (cx, cy) and returns a fresh Element[].

import { createShape, createSticky, createText, type Element } from '@livediagram/document';
import { AREAS } from './template-builders-canvases';
import { TEMPLATE_CONTENT_LAYER_ID, TEMPLATE_SCAFFOLD_LAYER_ID } from './template-layers';

// Maurya's split: what we build (Product), what we promise (Value) and who we sell it to (Market).
const LEAN_AREAS = {
  product: AREAS.infrastructure,
  value: AREAS.offer,
  market: AREAS.customers,
} as const;

type LeanArea = keyof typeof LEAN_AREAS;

const LEAN_KEY: { area: LeanArea; label: string }[] = [
  { area: 'product', label: 'Product' },
  { area: 'value', label: 'Value' },
  { area: 'market', label: 'Market' },
];

type LeanBlock = {
  title: string;
  prompt: string;
  icon: string;
  area: LeanArea;
  // Maurya's fill order (1 = start here).
  step: number;
  // Grid slot, as the Business Model Canvas's: a column (0..4) and its part ('full' spans the top area, 'upper' /
  // 'lower' its halves, 'base' the bottom row, where col 0 / 1 pick the left / right half).
  col: number;
  part: 'full' | 'upper' | 'lower' | 'base';
  notes: string[];
  // A tall block's companion box under its divider: a heading and one note.
  companion?: { title: string; note: string };
};

const LEAN_BLOCKS: LeanBlock[] = [
  {
    title: 'Problem',
    prompt: 'Top three problems your customers have',
    icon: 'alert-triangle',
    area: 'product',
    step: 1,
    col: 0,
    part: 'full',
    notes: [
      'No way to know a walker is reliable until something goes wrong',
      'Walkers cancel at the last minute, with no backup',
      'No idea where the dog went, or for how long',
    ],
    companion: {
      title: 'Existing Alternatives',
      note: 'Neighbours, Facebook groups, big walking apps',
    },
  },
  {
    title: 'Solution',
    prompt: 'The simplest fix for each problem',
    icon: 'check-circle',
    area: 'product',
    step: 4,
    col: 1,
    part: 'upper',
    notes: [
      'Walkers vetted in person and DBS checked',
      'Live map and a photo report on every walk',
    ],
  },
  {
    title: 'Key Metrics',
    prompt: 'The numbers that show it is working',
    icon: 'bar-chart',
    area: 'product',
    step: 8,
    col: 1,
    part: 'lower',
    notes: ['Walks booked per week', 'Owners who rebook within 14 days'],
  },
  {
    title: 'Unique Value Proposition',
    prompt: 'One clear message: why you, and why now',
    icon: 'star',
    area: 'value',
    step: 3,
    col: 2,
    part: 'full',
    notes: [
      'Vetted local walkers, live GPS on every walk, and a backup if anyone cancels',
      'A photo report card after every walk',
    ],
    companion: {
      title: 'High-Level Concept',
      note: 'Uber for dog walks, with a neighbour you trust',
    },
  },
  {
    title: 'Unfair Advantage',
    prompt: 'What cannot easily be copied or bought',
    icon: 'shield',
    area: 'market',
    step: 9,
    col: 3,
    part: 'upper',
    notes: ['30 Bristol vets already refer to us', 'Founder ran a dog rescue for eight years'],
  },
  {
    title: 'Channels',
    prompt: 'Your path to customers',
    icon: 'send',
    area: 'market',
    step: 5,
    col: 3,
    part: 'lower',
    notes: ['Vets and groomers hand out a free first walk', 'Instagram ads in three postcodes'],
  },
  {
    title: 'Customer Segments',
    prompt: 'Who has the problem?',
    icon: 'users',
    area: 'market',
    step: 2,
    col: 4,
    part: 'full',
    notes: [
      'City dog owners at work 9 to 5',
      'Owners of anxious or reactive dogs',
      'Older owners who can no longer walk far',
    ],
    companion: {
      title: 'Early Adopters',
      note: 'New puppy owners going back to the office',
    },
  },
  {
    title: 'Cost Structure',
    prompt: 'What it costs to build and run',
    icon: 'credit-card',
    area: 'product',
    step: 7,
    col: 0,
    part: 'base',
    notes: [
      'Vetting · £45 a walker',
      'Insurance · £1,800 a year',
      'Ads for the first 500 owners · £6k',
    ],
  },
  {
    title: 'Revenue Streams',
    prompt: 'How you make money, and how much',
    icon: 'dollar-sign',
    area: 'market',
    step: 6,
    col: 1,
    part: 'base',
    notes: [
      '£14 a 30-minute walk, we keep 20%',
      'Pack of 10 walks · £125',
      'Peace of mind plan · £6 a month',
    ],
  },
];

export function buildLeanCanvas(cx: number, cy: number): Element[] {
  const colW = 380;
  const gap = 16;
  const pad = 18;
  const headerH = 40;
  const promptH = 24;
  const iconSize = 32;
  const noteGap = 12;
  const halfNoteH = 64;
  const fullNoteH = 88;
  const heroNoteH = 176;
  const baseNoteH = 72;
  const chipSize = 32;
  const titleH = 48;
  const captionH = 28;
  const headGap = 36;
  // The companion box under a tall block's divider: the gap over the rule, its heading and its note.
  const ruleGap = 12;
  const companionHeadH = 28;
  const companionNoteH = 64;
  const companionH = ruleGap + companionHeadH + 6 + companionNoteH + pad;
  const notesTop = pad + headerH + promptH + noteGap;
  const halfH = notesTop + 2 * halfNoteH + noteGap + pad;
  const topH = halfH * 2 + gap;
  const baseH = notesTop + baseNoteH + pad;
  const totalW = 5 * colW + 4 * gap;
  const baseW = (totalW - gap) / 2;
  const totalH = titleH + captionH + headGap + topH + gap + baseH;
  const x0 = cx - totalW / 2;
  const y0 = cy - totalH / 2;
  const gridTop = y0 + titleH + captionH + headGap;

  const scaffold = { layerId: TEMPLATE_SCAFFOLD_LAYER_ID };
  const content = { layerId: TEMPLATE_CONTENT_LAYER_ID };
  const elements: Element[] = [
    {
      ...createText(x0, y0),
      width: totalW / 2,
      height: titleH,
      label: 'Pawprint · Lean Canvas: dog walks you can trust',
      textSize: 'lg',
      textBold: true,
      textAlignX: 'left',
      ...content,
    },
    {
      ...createText(x0, y0 + titleH),
      width: totalW,
      height: captionH,
      label:
        'Fill it in one sitting, in the numbered order. Every sticky is a guess to test: leave a box blank rather than invent an answer.',
      textSize: 'sm',
      textColor: '#64748b',
      textAlignX: 'left',
      ...scaffold,
    },
  ];

  // The key, right-aligned on the title row: Product, Value, Market, in the canvas's left-to-right order.
  const keyW = 150;
  const keyGap = 10;
  const keyH = 32;
  LEAN_KEY.forEach((k, i) => {
    const area = LEAN_AREAS[k.area];
    elements.push({
      ...createShape(
        'stadium',
        x0 + totalW - (LEAN_KEY.length - i) * (keyW + keyGap) + keyGap,
        y0 + (titleH - keyH) / 2,
      ),
      width: keyW,
      height: keyH,
      label: k.label,
      textSize: 'sm',
      textBold: true,
      fillColor: area.fill,
      strokeColor: area.stroke,
      textColor: area.header,
      themeLockFill: true,
      ...scaffold,
    });
  });

  const slot = (b: LeanBlock): { x: number; y: number; w: number; h: number } => {
    if (b.part === 'base') {
      return { x: x0 + b.col * (baseW + gap), y: gridTop + topH + gap, w: baseW, h: baseH };
    }
    const x = x0 + b.col * (colW + gap);
    if (b.part === 'full') return { x, y: gridTop, w: colW, h: topH };
    return { x, y: gridTop + (b.part === 'lower' ? halfH + gap : 0), w: colW, h: halfH };
  };

  for (const b of LEAN_BLOCKS) {
    const area = LEAN_AREAS[b.area];
    const hero = b.area === 'value';
    const { x, y, w, h } = slot(b);
    const innerW = w - pad * 2;
    elements.push(
      {
        ...createShape('square', x, y),
        width: w,
        height: h,
        fillColor: area.fill,
        strokeColor: area.stroke,
        strokeWidth: hero ? 'thick' : 'thin',
        ...scaffold,
      },
      {
        ...createText(x + pad, y + pad),
        width: innerW - iconSize - 8,
        height: headerH,
        label: b.title,
        textSize: 'md',
        textBold: true,
        textAlignX: 'left',
        textColor: area.header,
        ...scaffold,
      },
      {
        ...createShape('icon', x + w - pad - iconSize, y + pad + (headerH - iconSize) / 2),
        width: iconSize,
        height: iconSize,
        iconId: b.icon,
        strokeColor: area.header,
        ...scaffold,
      },
      {
        ...createText(x + pad, y + pad + headerH),
        width: innerW,
        height: promptH,
        label: b.prompt,
        textSize: 'sm',
        textColor: '#64748b',
        textAlignX: 'left',
        ...scaffold,
      },
      // The fill-order chip on the block's top-left corner, as the Business Model Canvas carries it.
      {
        ...createShape('circle', x - chipSize / 2 + 2, y - chipSize / 2 + 2),
        width: chipSize,
        height: chipSize,
        label: String(b.step),
        textSize: 'sm',
        textBold: true,
        fillColor: area.sticky.fill,
        strokeColor: area.header,
        textColor: area.header,
        themeLockFill: true,
        ...scaffold,
      },
    );

    const noteY = y + notesTop;
    const note = (label: string, nx: number, ny: number, nw: number, nh: number, big = false) =>
      elements.push({
        ...createSticky(nx, ny),
        width: nw,
        height: nh,
        label,
        textSize: big ? 'md' : 'sm',
        fillColor: area.sticky.fill,
        textColor: area.sticky.text,
        ...content,
      });
    if (b.part === 'base') {
      const nw = (innerW - noteGap * (b.notes.length - 1)) / b.notes.length;
      b.notes.forEach((n, i) => note(n, x + pad + i * (nw + noteGap), noteY, nw, baseNoteH));
    } else if (b.part === 'full') {
      // The proposition's headline gets the big note; every other tall block stacks even notes.
      let ny = noteY;
      b.notes.forEach((n, i) => {
        const big = hero && i === 0;
        const nh = big ? heroNoteH : fullNoteH;
        note(n, x + pad, ny, innerW, nh, big);
        ny += nh + noteGap;
      });
      if (hero) {
        // A sticker on the headline's corner, as the Business Model Canvas's sparkle sits on its promise.
        const stickerSize = 64;
        elements.push({
          ...createShape(
            'sticker',
            x + w - pad - stickerSize - 12,
            noteY + heroNoteH - stickerSize - 12,
          ),
          width: stickerSize,
          height: stickerSize,
          stickerId: 'emoji-dog',
          ...content,
        });
      }
    } else {
      b.notes.forEach((n, i) =>
        note(n, x + pad, noteY + i * (halfNoteH + noteGap), innerW, halfNoteH),
      );
    }

    if (b.companion) {
      // The companion box: a rule in the block's border hue, its heading, and one note.
      const ruleY = y + h - companionH;
      elements.push(
        {
          ...createShape('square', x + pad, ruleY),
          width: innerW,
          height: 2,
          fillColor: area.stroke,
          strokeColor: area.stroke,
          themeLockFill: true,
          ...scaffold,
        },
        {
          ...createText(x + pad, ruleY + ruleGap),
          width: innerW,
          height: companionHeadH,
          label: b.companion.title,
          textSize: 'sm',
          textBold: true,
          textAlignX: 'left',
          textColor: area.header,
          ...scaffold,
        },
      );
      note(b.companion.note, x + pad, ruleY + ruleGap + companionHeadH + 6, innerW, companionNoteH);
    }
  }

  return elements;
}
