// Restaurant Menu template (kind `restaurant-menu`, docs/specs/008-canvas/canvas-and-palette.md "Print templates"): a
// made-up seasonal bistro's dinner menu on one A4 portrait page, ready to print. It is led by its type, as a good
// menu is:
//
//   - the restaurant's name in a tracked display serif, its tagline and the season under a rule with a leaf;
//   - Starters and Mains down the left column, Sides, Desserts and Drinks down the right, each under a small-capitals
//     heading that runs a fine rule to the column's edge;
//   - each dish its name, dotted leaders to its dietary marks in the accent colour and a right-aligned price, and a line
//     of description in italics;
//   - a foot with the key to the marks, the allergy line, the address and the opening hours.
//
// The colours are the menu's own and locked against the theme, on paper of its own (a full-bleed locked panel, as
// the Résumé's). Every line is a text of its own, so a dish or a price changes by retyping it. A builder never
// measures the DOM, so a leader runs from the estimated end of its dish's name and marks (textWordsWidth) to its price.
//
// Pure: () -> Element[], placed on the menu's page (restaurantMenuPages) whatever centre is passed.

import {
  pageMargin,
  textWordsWidth,
  type Element,
  type Page,
  type TextElement,
} from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { fitted, kicker } from './page-layouts-set-covers-parts';
import { glyph, panel } from './template-page-design';
import { pageKits, templatePage } from './template-page-kit';

const PAPER = '#faf6ee';
const INK = '#26231f';
const MUTED = '#6b6358';
const ACCENT = '#3e5c4b';
const RULE = '#cfc6b6';
const LEADER = '#a89f90';
const DISPLAY = 'abril-fatface';

type Dish = { name: string; marks?: string; price: string; about?: string };
type Section = { title: string; dishes: readonly Dish[] };

const LEFT: readonly Section[] = [
  {
    title: 'Starters',
    dishes: [
      {
        name: 'Roast squash soup',
        marks: 'V',
        price: '£8',
        about: 'Sage brown butter, toasted seeds, sourdough',
      },
      {
        name: 'Smoked mackerel pâté',
        price: '£9',
        about: 'Pickled cucumber, horseradish, toasted rye',
      },
      {
        name: 'Burrata',
        marks: 'V · GF',
        price: '£11',
        about: 'Blood orange, fennel, pistachio, olive oil',
      },
      {
        name: 'Whitstable oysters, six',
        marks: 'GF',
        price: '£16',
        about: 'Shallot vinegar, lemon, hot sauce',
      },
    ],
  },
  {
    title: 'Mains',
    dishes: [
      {
        name: 'Pan-roasted hake',
        marks: 'GF',
        price: '£24',
        about: 'Mussels, leeks, cider and tarragon cream',
      },
      {
        name: 'Slow-cooked beef shin',
        marks: 'GF',
        price: '£26',
        about: 'Celeriac purée, cavolo nero, red wine jus',
      },
      {
        name: 'Wild mushroom risotto',
        marks: 'V · GF',
        price: '£18',
        about: 'Aged parmesan, crispy sage, lemon',
      },
      {
        name: 'Squash and chickpea tagine',
        marks: 'VG',
        price: '£17',
        about: 'Apricot, preserved lemon, herb couscous',
      },
      {
        name: 'Juniper burger',
        price: '£19',
        about: 'Dry-aged beef, smoked cheddar, fries',
      },
    ],
  },
];

const RIGHT: readonly Section[] = [
  {
    title: 'Sides',
    dishes: [
      { name: 'Rosemary fries', marks: 'VG · GF', price: '£5' },
      { name: 'Honey-roast carrots, dukkah', marks: 'V', price: '£5' },
      { name: 'Buttered greens', marks: 'V · GF', price: '£5' },
      { name: 'House salad', marks: 'VG · GF', price: '£4.50' },
    ],
  },
  {
    title: 'Desserts',
    dishes: [
      {
        name: 'Sticky toffee pudding',
        marks: 'V',
        price: '£8',
        about: 'Salted caramel, clotted cream ice cream',
      },
      {
        name: 'Dark chocolate tart',
        marks: 'V',
        price: '£8.50',
        about: 'Crème fraîche, cocoa nib brittle',
      },
      {
        name: 'Lemon posset',
        marks: 'V',
        price: '£7',
        about: 'Poached rhubarb, brown butter shortbread',
      },
    ],
  },
  {
    title: 'Drinks',
    dishes: [
      {
        name: 'Juniper gin and tonic',
        price: '£9',
        about: 'Kentish gin, rosemary, pink grapefruit',
      },
      {
        name: 'Rhubarb spritz',
        price: '£5',
        about: 'Alcohol free: rhubarb shrub, soda, mint',
      },
      {
        name: 'House wine, 175ml',
        price: '£7.50',
        about: 'Red, white or rosé: ask what is open',
      },
      { name: 'Local pale ale, pint', price: '£6' },
    ],
  },
];

const KEY: readonly [string, string][] = [
  ['V', 'vegetarian'],
  ['VG', 'vegan'],
  ['GF', 'gluten free'],
];
const ALLERGIES =
  'Please tell us about any allergies before you order. A 12.5% service charge is added to tables of six or more.';
const ADDRESS = '14 Harbour Street, Whitstable · 01632 960418';
const HOURS = 'Open Tuesday to Saturday, 12 to 3 and 6 to 10 · Sunday, 12 to 4';

const MENU_PAGE = templatePage(1, 'a4', 'portrait', 'Menu');

/** The menu's page: one A4 portrait sheet. */
export function restaurantMenuPages(): Page[] {
  return [MENU_PAGE];
}

// Where a text's words end, from its left edge: the fit's estimate less its margin (textWordsWidth adds a tenth and
// 8 px so the words never wrap), and less the share the estimate's Inter advances run wider than the menu's serif, so
// a leader starts just after the words rather than a word's width away.
const SERIF_SHARE = 0.92;
const wordsEnd = (t: TextElement) => ((textWordsWidth(t) - 8) / 1.1) * SERIF_SHARE;

// Heights in units: a dish's name line, its description line, the space after a dish, a section's heading.
const NAME_H = 3.4;
const ABOUT_H = 3;
const DISH_GAP = 1.2;
const HEAD_H = 6;
const SECTION_GAP = 2.5;

// One dish at (x, y) across a column `w` wide: the name, a dotted leader, its marks, the price and the description
// under them. Returns its elements and the height it took.
function dish(k: Kit, x: number, y: number, w: number, d: Dish): { els: Element[]; h: number } {
  const { u } = k;
  const name = k.text(x, y, w * 0.8, u * NAME_H, d.name, {
    textBold: true,
    textScale: 0.8,
    textColor: INK,
    textAlignY: 'middle',
  });
  const end = x + wordsEnd(name);
  const els: Element[] = [name];
  const priceW = u * 12;
  const price = k.text(x + w - priceW, y, priceW, u * NAME_H, d.price, {
    textScale: 0.8,
    textAlignX: 'right',
    textAlignY: 'middle',
    textColor: INK,
  });
  // The marks sit just before the price, right-aligned to it, so the leader runs from the name to them.
  let stop = x + w - wordsEnd(price);
  if (d.marks) {
    const marksW = u * 14;
    const marks = k.text(stop - u * 1.2 - marksW, y, marksW, u * NAME_H, d.marks, {
      textSize: 'sm',
      textBold: true,
      textScale: 0.86,
      textColor: ACCENT,
      textAlignX: 'right',
      textAlignY: 'middle',
    });
    els.push(marks);
    stop = stop - u * 1.2 - wordsEnd(marks);
  }
  const from = end + u * 1.5;
  const to = stop - u * 1.2;
  if (to - from > u * 2) {
    els.push(
      k.shape('square', from, y + u * NAME_H * 0.68, to - from, 1, {
        label: '',
        fillColor: 'transparent',
        strokeColor: LEADER,
        strokeWidth: 'thin',
        strokeStyle: 'dotted',
        borderRadius: 'none',
      }),
    );
  }
  els.push(price);
  if (!d.about) return { els, h: NAME_H + DISH_GAP };
  els.push(
    k.text(x, y + u * NAME_H, w, u * ABOUT_H, d.about, {
      textSize: 'sm',
      textItalic: true,
      textColor: MUTED,
      textAlignY: 'middle',
    }),
  );
  return { els, h: NAME_H + ABOUT_H + DISH_GAP };
}

// A column of sections from `top`: each heading in tracked capitals with a fine rule to the column's edge, then its
// dishes.
function column(
  k: Kit,
  x: number,
  top: number,
  w: number,
  sections: readonly Section[],
): Element[] {
  const { u } = k;
  const els: Element[] = [];
  let y = top;
  sections.forEach((s, i) => {
    if (i > 0) y += u * SECTION_GAP;
    const head = kicker(k, x, y, w, s.title, {
      textSize: 'sm',
      textScale: 1.25,
      textColor: ACCENT,
      letterSpacing: 0.22,
    });
    const ruleX = x + wordsEnd(head) + u * 2;
    els.push(head, panel(k, ruleX, y + u * 2.5, x + w - ruleX, 1, RULE, { borderRadius: 'none' }));
    y += u * HEAD_H;
    for (const d of s.dishes) {
      const { els: dishEls, h } = dish(k, x, y, w, d);
      els.push(...dishEls);
      y += u * h;
    }
  });
  return els;
}

// The masthead: the town, the name, the tagline, a rule with a leaf, and the menu's sitting and season.
function masthead(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const centred = { textAlignX: 'center' } as const;
  const ruleW = u * 14;
  const leaf = u * 3.2;
  const ruleY = u * 23.5;
  return [
    kicker(k, 0, 0, W, 'Est. 2019 · Whitstable', {
      ...centred,
      textSize: 'sm',
      textColor: ACCENT,
      letterSpacing: 0.3,
    }),
    {
      ...fitted(k, W * 0.2, u * 4.5, W * 0.6, u * 13, 'JUNIPER', 'center', 0.16),
      font: DISPLAY,
      textColor: INK,
    },
    k.text(0, u * 17.5, W, u * 4.5, 'Seasonal kitchen and wine bar', {
      ...centred,
      textItalic: true,
      textScale: 0.95,
      textColor: MUTED,
      textAlignY: 'middle',
    }),
    panel(k, W / 2 - leaf / 2 - u * 1.5 - ruleW, ruleY, ruleW, 1, RULE, { borderRadius: 'none' }),
    glyph(k, 'leaf', W / 2 - leaf / 2, ruleY - leaf / 2, leaf, ACCENT),
    panel(k, W / 2 + leaf / 2 + u * 1.5, ruleY, ruleW, 1, RULE, { borderRadius: 'none' }),
    kicker(k, 0, u * 26.5, W, 'Dinner · Winter 2026', {
      ...centred,
      textSize: 'sm',
      textScale: 1.1,
      textColor: INK,
      letterSpacing: 0.3,
    }),
  ];
}

// The foot: a rule, the key to the marks (each mark in the accent, its meaning after it), the allergy line, the
// address and the hours.
function foot(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = H - u * 17;
  const centred = { textAlignX: 'center' } as const;
  const keyY = top + u * 2.4;
  const pairGap = u * 4;
  const pairs = KEY.map(([mark, meaning]) => {
    const m = k.text(0, keyY, u * 8, u * 3.6, mark, {
      textSize: 'sm',
      textBold: true,
      textColor: ACCENT,
      textAlignY: 'middle',
    });
    const t = k.text(0, keyY, u * 20, u * 3.6, meaning, {
      textSize: 'sm',
      textColor: MUTED,
      textAlignY: 'middle',
    });
    return { m, t, mw: wordsEnd(m), tw: wordsEnd(t) };
  });
  const gapIn = u * 0.8;
  const total =
    pairs.reduce((sum, p) => sum + p.mw + gapIn + p.tw, 0) + pairGap * (pairs.length - 1);
  let x = (W - total) / 2;
  const keyEls: Element[] = [];
  for (const p of pairs) {
    keyEls.push(
      { ...p.m, x: Math.round(k.box.x + x) },
      { ...p.t, x: Math.round(k.box.x + x + p.mw + gapIn) },
    );
    x += p.mw + gapIn + p.tw + pairGap;
  }
  const line = (y: number, label: string, extra: Partial<TextElement> = {}) =>
    k.text(0, y, W, u * 3.4, label, {
      ...centred,
      textSize: 'sm',
      textColor: MUTED,
      textAlignY: 'middle',
      ...extra,
    });
  return [
    panel(k, 0, top, W, 1, RULE, { borderRadius: 'none' }),
    ...keyEls,
    line(top + u * 6.6, ALLERGIES, { textItalic: true, textScale: 0.92 }),
    line(top + u * 11, ADDRESS, { textBold: true, textColor: INK }),
    line(top + u * 14, HOURS),
  ];
}

export function buildRestaurantMenu(): Element[] {
  const [k] = pageKits(restaurantMenuPages());
  const { width: W, height: H } = k!.box;
  const { u } = k!;
  const b = pageMargin(MENU_PAGE);
  const gap = u * 7;
  const colW = (W - gap) / 2;
  const top = u * 34;
  return [
    panel(k!, -b, -b, W + 2 * b, H + 2 * b, PAPER, { borderRadius: 'none' }),
    ...masthead(k!),
    ...column(k!, 0, top, colW, LEFT),
    ...column(k!, colW + gap, top, colW, RIGHT),
    ...foot(k!),
  ];
}
