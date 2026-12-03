// Restaurant Menu template (kind `restaurant-menu`, docs/specs/008-canvas/canvas-and-palette.md "Print templates"): a
// made-up seasonal bistro's dinner menu on one A4 portrait page, ready to print. It is led by its type, as a good
// menu is:
//
//   - the restaurant's name in a tracked display serif, its tagline and the season under a rule with a leaf;
//   - Starters and Mains down the left column, Sides, Desserts and Drinks down the right, each under a small-capitals
//     heading over a fine rule the column's width;
//   - each dish its name with its dietary marks after it in small accent capitals, the price right-aligned in a fixed
//     column, and a line of description in italics;
//   - a foot with the key to the marks, the allergy line, the address and the opening hours.
//
// The colours are the menu's own and locked against the theme, on paper of its own (a full-bleed locked panel, as
// the Résumé's). Every line is a text of its own, so a dish or a price changes by retyping it. Nothing is placed by an
// estimated width: a dish's marks are a run of its name's text, and its price sits in a fixed right-aligned column.
//
// Pure: () -> Element[], placed on the menu's page (restaurantMenuPages) whatever centre is passed.

import { pageMargin, type Element, type Page, type TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { fitted, kicker } from './page-layouts-set-covers-parts';
import { glyph, panel } from './template-page-design';
import { pageKits, templatePage } from './template-page-kit';

const PAPER = '#faf6ee';
const INK = '#26231f';
const MUTED = '#6b6358';
const ACCENT = '#3e5c4b';
const RULE = '#cfc6b6';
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
        name: 'Squash tagine',
        marks: 'VG',
        price: '£17',
        about: 'Chickpeas, apricot, preserved lemon, couscous',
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
      { name: 'Honey-roast carrots', marks: 'V', price: '£5' },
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

// The dietary marks after a dish's name, and the key's marks: a run of the name's own text, so the renderer sets them
// where the name's words end, whatever the face or the words (no estimate of a width anywhere on the menu).
const MARK_RUN = { size: 'sm', color: ACCENT, bold: true } as const;

// Heights in units: a dish's name line, its description line, the space after a dish, a section's heading.
const NAME_H = 3.4;
const ABOUT_H = 3;
const DISH_GAP = 1.2;
const HEAD_H = 6;
const SECTION_GAP = 2.5;

// One dish at (x, y) across a column `w` wide: the name with its marks after it, the price right-aligned in a fixed
// column, and the description under them.
function dish(k: Kit, x: number, y: number, w: number, d: Dish): { els: Element[]; h: number } {
  const { u } = k;
  const priceW = u * 8;
  const nameW = w - priceW - u;
  const label = d.marks ? `${d.name}  ${d.marks}` : d.name;
  const els: Element[] = [
    k.text(x, y, nameW, u * NAME_H, label, {
      textBold: true,
      textScale: 0.8,
      textColor: INK,
      textAlignY: 'middle',
      ...(d.marks ? { richText: [{ text: d.name }, { text: `  ${d.marks}`, ...MARK_RUN }] } : {}),
    }),
    k.text(x + w - priceW, y, priceW, u * NAME_H, d.price, {
      textScale: 0.8,
      textAlignX: 'right',
      textAlignY: 'middle',
      textColor: INK,
    }),
  ];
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
    // A fine rule the column's width under the heading.
    els.push(head, panel(k, x, y + u * 4.6, w, 1, RULE, { borderRadius: 'none' }));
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
  // The key on one line, each mark a run in the accent, centred as the renderer sets it.
  const runs = KEY.flatMap(([mark, meaning], i) => [
    ...(i > 0 ? [{ text: '  ·  ' }] : []),
    { text: mark, ...MARK_RUN },
    { text: ` ${meaning}` },
  ]);
  const key = k.text(0, top + u * 2.4, W, u * 3.6, runs.map((r) => r.text).join(''), {
    ...centred,
    textSize: 'sm',
    textColor: MUTED,
    textAlignY: 'middle',
    richText: runs,
  });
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
    key,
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
