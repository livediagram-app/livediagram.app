// Invitation template (kind `invitation`, docs/specs/008-canvas/canvas-and-palette.md "Print templates"): a made-up
// 30th birthday dinner on one A4 portrait page (a 5 x 7 card's proportions), to print or send as a picture. It is
// what a guest keeps on the fridge, not a public notice (the Event Poster) nor a card to sign (the Group Card):
//
//   - a cream card with a forest-green arch rising from its foot, edged in gold with a fine gold line inside it;
//   - gold, blush and sage confetti on the shoulders round the arch's top, and five balloons drawn from shapes;
//   - inside the arch: the kicker, the guest of honour's name, "30th" set huge in gold and the occasion, the host
//     line, the day, date and time between gold rules, the place, what the night holds, the dress code and the RSVP.
//
// Every line is a text of its own, so changing the name, the date or the place is retyping one line. The colours are
// the invitation's own and locked against the theme, on paper of its own (full-bleed locked panels, as the Résumé's).
//
// Pure: () -> Element[], placed on the invitation's page (invitationPages) whatever centre is passed.

import { pageMargin, type Element, type Page, type TextElement } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { fitted, kicker } from './page-layouts-set-covers-parts';
import { lockedFill, panel } from './template-page-design';
import { pageKits, templatePage } from './template-page-kit';

const CREAM = '#f8f2e7';
const FOREST = '#1f3b33';
const GOLD = '#d4af5a';
const BLUSH = '#f1c3b1';
const SAGE = '#9fb8a5';
const GOLD_DEEP = '#b08d3c';
const LIGHT = '#fbf4e6';
const SOFT = '#cfdcd2';
const DISPLAY = 'abril-fatface';

const HOST = 'Hosted with love by Jonah and the Okafor family';
const DAY = 'Saturday';
const DATE = '14';
const MONTH = 'March 2027';
const TIME = '7.30 pm';
const PLACE = 'The Orangery at Ashcombe House';
const ADDRESS = 'Mill Lane, Ashcombe, Bath';
const NIGHT = 'Dinner, toasts and dancing until late';
const DRESS = 'Dress code: garden party';
const RSVP = 'RSVP to Jonah by 21 February';
const CONTACT = '07700 900461 · jonah.okafor@example.com';

// Confetti on the shoulders round the arch's top: x as a share of the box's width, y in units, size in units, colour
// and shape. Placed by hand so no piece sits on the arch.
const CONFETTI: readonly [number, number, number, string, 'circle' | 'diamond'][] = [
  [0.03, -4, 1.6, GOLD, 'circle'],
  [0.12, 2, 1.1, BLUSH, 'diamond'],
  [0.22, -5, 1.3, SAGE, 'circle'],
  [0.31, 3, 1.0, GOLD, 'diamond'],
  [0.4, -6, 1.2, BLUSH, 'circle'],
  [0.5, 1.5, 1.4, GOLD, 'diamond'],
  [0.6, -5.5, 1.1, SAGE, 'circle'],
  [0.69, 2.5, 1.2, BLUSH, 'circle'],
  [0.78, -4, 1.5, GOLD, 'diamond'],
  [0.88, 3, 1.0, SAGE, 'diamond'],
  [0.97, -3, 1.3, BLUSH, 'circle'],
  [-0.04, 14, 1.2, BLUSH, 'diamond'],
  [-0.02, 30, 1.4, GOLD, 'circle'],
  [-0.05, 46, 1.0, SAGE, 'circle'],
  [1.02, 24, 1.2, GOLD, 'diamond'],
  [1.04, 40, 1.4, BLUSH, 'circle'],
  [1.01, 55, 1.0, SAGE, 'diamond'],
];

// Balloons on the shoulders round the arch's top, drawn from shapes: x as a share of the box's width, y and width in
// units, colour and tilt. Each string runs down from its knot.
const BALLOONS: readonly [number, number, number, string, number][] = [
  [0.02, 4, 7, BLUSH, -12],
  [0.1, -1, 6, GOLD, 4],
  [0.06, 12, 6.4, SAGE, -4],
  [0.92, 6, 6.8, GOLD, 10],
  [0.99, 14, 5.8, BLUSH, -6],
];

const INVITATION_PAGE = templatePage(1, 'a4', 'portrait', 'Invitation');

/** The invitation's page: one A4 portrait sheet. */
export function invitationPages(): Page[] {
  return [INVITATION_PAGE];
}

// An arch: a disc for its round top and a panel down from the disc's middle to `bottom`, in one locked colour.
function arch(k: Kit, x: number, top: number, w: number, bottom: number, fill: string): Element[] {
  return [
    k.shape('circle', x, top, w, w, { label: '', ...lockedFill(fill) }),
    panel(k, x, top + w / 2, w, bottom - top - w / 2, fill, { borderRadius: 'none' }),
  ];
}

// One balloon: an oval body, a small knot under it and a fine string, the whole turned by `tilt` degrees about the
// body's middle (the string turned with it).
function balloon(
  k: Kit,
  cx: number,
  top: number,
  w: number,
  fill: string,
  tilt: number,
): Element[] {
  const { u } = k;
  const h = w * 1.22;
  const knot = u * 1.4;
  const string = u * 10;
  const rad = (tilt * Math.PI) / 180;
  // A point `d` below the body's middle, turned with it: (0, d) turned is (-d sin, d cos).
  const below = (d: number) => [cx - d * Math.sin(rad), top + h / 2 + d * Math.cos(rad)] as const;
  const [kx, ky] = below(h / 2 + knot * 0.3);
  const [sx, sy] = below(h / 2 + knot * 0.6 + string / 2);
  return [
    panel(k, sx - 0.5, sy - string / 2, 1, string, GOLD_DEEP, {
      borderRadius: 'none',
      rotation: tilt,
    }),
    k.shape('triangle', kx - knot / 2, ky - knot / 2, knot, knot, {
      label: '',
      ...lockedFill(fill),
    }),
    k.shape('circle', cx - w / 2, top, w, h, { label: '', ...lockedFill(fill), rotation: tilt }),
    // The shine: a small pale oval near the top left.
    k.shape('circle', cx - w * 0.28, top + h * 0.16, w * 0.18, h * 0.22, {
      label: '',
      ...lockedFill('#ffffff'),
      opacity: 0.45,
      rotation: tilt - 20,
    }),
  ];
}

// The card, the arch with its gold edge and inner line, and the confetti and balloons round it.
function card(k: Kit, b: number): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const w = W * 0.8;
  const x = (W - w) / 2;
  const top = u * 9;
  const bottom = H + b;
  const edge = u * 0.8;
  const inset = u * 2;
  const line = 2;
  return [
    panel(k, -b, -b, W + 2 * b, H + 2 * b, CREAM, { borderRadius: 'none' }),
    ...CONFETTI.map(([fx, fy, s, colour, shape]) =>
      k.shape(shape, fx * W - (s * u) / 2, fy * u - (s * u) / 2, s * u, s * u, {
        label: '',
        ...lockedFill(colour),
      }),
    ),
    ...arch(k, x - edge, top - edge, w + 2 * edge, bottom, GOLD),
    ...arch(k, x, top, w, bottom, FOREST),
    ...arch(k, x + inset, top + inset, w - 2 * inset, bottom, GOLD),
    ...arch(k, x + inset + line, top + inset + line, w - 2 * (inset + line), bottom, FOREST),
    ...BALLOONS.flatMap(([fx, fy, size, colour, tilt]) =>
      balloon(k, fx * W, fy * u, size * u, colour, tilt),
    ),
  ];
}

// A line of tracked capitals centred on the card.
function caps(k: Kit, y: number, label: string, extra: Partial<TextElement>): TextElement {
  return kicker(k, 0, y, k.box.width, label, { textAlignX: 'center', ...extra });
}

// A short gold rule with a diamond at its middle.
function flourish(k: Kit, y: number, w: number): Element[] {
  const { width: W } = k.box;
  const d = k.u * 2;
  return [
    panel(k, (W - w) / 2, y, w, 2, GOLD, { borderRadius: 'none' }),
    k.shape('diamond', (W - d) / 2, y + 1 - d / 2, d, d, { label: '', ...lockedFill(GOLD) }),
  ];
}

// The day and the time either side of the date, each between two gold rules.
function when(k: Kit, y: number): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const dateW = u * 18;
  const cellW = u * 20;
  const gap = u * 3;
  const cell = (x: number, label: string): Element[] => [
    panel(k, x, y + u * 2, cellW, 2, GOLD, { borderRadius: 'none' }),
    kicker(k, x, y + u * 3.6, cellW, label, {
      textAlignX: 'center',
      textSize: 'sm',
      textScale: 1.15,
      textColor: LIGHT,
    }),
    panel(k, x, y + u * 10, cellW, 2, GOLD, { borderRadius: 'none' }),
  ];
  return [
    ...cell(W / 2 - dateW / 2 - gap - cellW, DAY),
    {
      ...fitted(k, W / 2 - dateW / 2, y - u * 1.5, dateW, u * 12, DATE, 'center'),
      textColor: GOLD,
    },
    kicker(k, W / 2 - dateW, y + u * 9.4, dateW * 2, MONTH, {
      textAlignX: 'center',
      textSize: 'sm',
      textColor: SOFT,
    }),
    ...cell(W / 2 + dateW / 2 + gap, TIME),
  ];
}

// Everything inside the arch, centred down it.
function words(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const centred = { textAlignX: 'center' } as const;
  const nameW = W * 0.6;
  const bigW = W * 0.5;
  return [
    caps(k, u * 30, 'Join us to celebrate', { textSize: 'sm', textScale: 1.2, textColor: GOLD }),
    {
      // The tab's serif in italics: the display face's italic sets the apostrophe adrift.
      ...fitted(k, (W - nameW) / 2, u * 36, nameW, u * 12, 'Maya’s', 'center'),
      textItalic: true,
      textColor: BLUSH,
    },
    {
      ...fitted(k, (W - bigW) / 2, u * 46, bigW, u * 26, '30th', 'center'),
      font: DISPLAY,
      textColor: GOLD,
    },
    caps(k, u * 72, 'Birthday dinner', { textScale: 1.05, textColor: LIGHT, letterSpacing: 0.3 }),
    k.text(W * 0.08, u * 79, W * 0.84, u * 5, HOST, {
      ...centred,
      textItalic: true,
      textScale: 0.86,
      textColor: SOFT,
      textAlignY: 'middle',
    }),
    ...flourish(k, u * 87, u * 26),
    ...when(k, u * 92),
    k.text(W * 0.1, u * 108, W * 0.8, u * 5, PLACE, {
      ...centred,
      textBold: true,
      textScale: 0.95,
      textColor: LIGHT,
      textAlignY: 'middle',
    }),
    k.text(W * 0.1, u * 113, W * 0.8, u * 4, ADDRESS, {
      ...centred,
      textSize: 'sm',
      textScale: 1.1,
      textColor: SOFT,
      textAlignY: 'middle',
    }),
    k.text(W * 0.1, u * 119, W * 0.8, u * 4.5, NIGHT, {
      ...centred,
      textItalic: true,
      textScale: 0.86,
      textColor: LIGHT,
      textAlignY: 'middle',
    }),
    caps(k, u * 124.5, DRESS, { textSize: 'sm', textScale: 1.05, textColor: GOLD }),
    ...flourish(k, u * 132, u * 14),
    k.text(W * 0.1, u * 135.5, W * 0.8, u * 4.5, RSVP, {
      ...centred,
      textBold: true,
      textScale: 0.86,
      textColor: LIGHT,
      textAlignY: 'middle',
    }),
    k.text(W * 0.1, u * 140.5, W * 0.8, u * 4, CONTACT, {
      ...centred,
      textSize: 'sm',
      textScale: 1.05,
      textColor: SOFT,
      textAlignY: 'middle',
    }),
  ];
}

export function buildInvitation(): Element[] {
  const [k] = pageKits(invitationPages());
  const b = pageMargin(INVITATION_PAGE);
  return [...card(k!, b), ...words(k!)];
}
