// Certificate template (kind `certificate`, docs/specs/008-canvas/canvas-and-palette.md "Print templates"): an award
// for a made-up bootcamp graduate on one A4 landscape page, ready to print or send as a PDF. It reads the way a
// certificate is read, from the frame inwards:
//
//   - a navy frame round the sheet, a gold line inside it and a gold diamond on each of its corners;
//   - the school's name, "Certificate" set large in a display serif over "of achievement" between two gold rules;
//   - "proudly presented to" and the recipient's name as the hero, over a gold rule with a diamond at its middle;
//   - one line on what it is for and the date it was awarded;
//   - two signatures (a handwritten name over a line, the printed name and role under it) either side of a gold seal
//     on two navy ribbon tails.
//
// The colours are the certificate's own and locked against the theme, on paper of its own (full-bleed locked panels,
// as the Résumé's), so its navy ink never lands on a dark theme's paper.
//
// Pure: () -> Element[], placed on the certificate's page (certificatePages) whatever centre is passed.

import {
  pageMargin,
  textWordsWidth,
  type Element,
  type Page,
  type TextElement,
} from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { fitted, kicker } from './page-layouts-set-covers-parts';
import { glyph, lockedFill, panel } from './template-page-design';
import { pageKits, templatePage } from './template-page-kit';

const NAVY = '#1b2a4a';
const GOLD = '#c9a54e';
const GOLD_DEEP = '#9a7a2e';
const PAPER = '#fdfaf2';
const INK = '#1b2a4a';
const MUTED = '#5b6474';
// The faces: a display serif for the heading and the name, a hand for the signatures.
const DISPLAY = 'abril-fatface';
const HAND = 'caveat';

const SCHOOL = 'Riverside Coding School';
const RECIPIENT = 'Sofia Marín';
const REASON =
  'For completing the twelve-week Web Development Bootcamp with distinction, and building a booking app now used by three local clinics.';
const AWARDED = 'Awarded 12 December 2026 · Bristol';
const SIGNERS = [
  { hand: 'Hannah Cole', name: 'Hannah Cole', role: 'Programme Director' },
  { hand: 'J. Okoye', name: 'Dr James Okoye', role: 'Head of School' },
] as const;

const CERTIFICATE_PAGE = templatePage(1, 'a4', 'landscape', 'Certificate');

/** The certificate's page: one A4 landscape sheet. */
export function certificatePages(): Page[] {
  return [CERTIFICATE_PAGE];
}

// The frame, on the whole sheet: navy, then the paper inset from it, a gold line inset again, the paper inside the
// line, and a gold diamond on each of the line's corners. `b` is the page's margin, the box's distance to the edge.
function frame(k: Kit, b: number): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const band = Math.round(b * 0.42);
  const gap = Math.round(u * 1.4);
  const line = 2;
  const at = (inset: number, fill: string) =>
    panel(k, -b + inset, -b + inset, W + 2 * (b - inset), H + 2 * (b - inset), fill, {
      borderRadius: 'none',
    });
  const lineAt = band + gap;
  const d = u * 3.2;
  const corners: [number, number][] = [
    [-b + lineAt, -b + lineAt],
    [W + b - lineAt, -b + lineAt],
    [-b + lineAt, H + b - lineAt],
    [W + b - lineAt, H + b - lineAt],
  ];
  return [
    at(0, NAVY),
    at(band, PAPER),
    at(lineAt, GOLD),
    at(lineAt + line, PAPER),
    ...corners.map(([x, y]) =>
      k.shape('diamond', x - d / 2, y - d / 2, d, d, { label: '', ...lockedFill(GOLD) }),
    ),
  ];
}

// A tracked line between two short gold rules, centred on the page.
function ruled(k: Kit, y: number, label: string, extra: Partial<TextElement>): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const text = kicker(k, 0, y, W, label, { textAlignX: 'center', ...extra });
  const half = textWordsWidth(text) / 2;
  const ruleW = u * 9;
  const ruleY = y + u * 2.4;
  return [
    text,
    panel(k, W / 2 - half - u * 1.5 - ruleW, ruleY, ruleW, 2, GOLD, { borderRadius: 'none' }),
    panel(k, W / 2 + half + u * 1.5, ruleY, ruleW, 2, GOLD, { borderRadius: 'none' }),
  ];
}

// The heading, the recipient and what it is for, centred down the sheet.
function body(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const centred = { textAlignX: 'center' } as const;
  const nameRuleW = W * 0.44;
  const nameRuleY = u * 59;
  const d = u * 2.4;
  return [
    kicker(k, 0, u * 2, W, SCHOOL, {
      ...centred,
      textSize: 'sm',
      textScale: 1.15,
      textColor: GOLD_DEEP,
    }),
    {
      ...fitted(k, 0, u * 8, W, u * 16, 'Certificate', 'center', 0.02),
      font: DISPLAY,
      textColor: NAVY,
    },
    ...ruled(k, u * 25, 'of achievement', { textSize: 'sm', textScale: 1.3, textColor: GOLD_DEEP }),
    k.text(0, u * 34, W, u * 5, 'This certificate is proudly presented to', {
      ...centred,
      textItalic: true,
      textScale: 0.9,
      textColor: MUTED,
      textAlignY: 'middle',
    }),
    {
      // The tab's serif in bold italics: the display face's italic hairlines vanish at a thumbnail's size.
      ...fitted(k, W * 0.1, u * 40, W * 0.8, u * 18, RECIPIENT, 'center'),
      textItalic: true,
      textColor: INK,
    },
    panel(k, (W - nameRuleW) / 2, nameRuleY, nameRuleW, 2, GOLD, { borderRadius: 'none' }),
    k.shape('diamond', (W - d) / 2, nameRuleY + 1 - d / 2, d, d, {
      label: '',
      ...lockedFill(GOLD),
    }),
    k.text(W * 0.12, u * 62.5, W * 0.76, u * 9, REASON, {
      ...centred,
      textScale: 0.86,
      textColor: INK,
    }),
    kicker(k, 0, u * 73, W, AWARDED, {
      ...centred,
      textSize: 'sm',
      textColor: GOLD_DEEP,
    }),
  ];
}

// The seal: a beaded gold disc, a navy face inside a fine gold ring and the award's glyph, on two ribbon tails with
// their ends notched.
function seal(k: Kit, cx: number, cy: number, d: number): Element[] {
  const { u } = k;
  const tailW = u * 5.5;
  const tailH = u * 13;
  const notchH = u * 2.6;
  const tails = [16, -16].flatMap((deg, i) => {
    const rad = (deg * Math.PI) / 180;
    const tx = cx + (i === 0 ? -u * 3.6 : u * 3.6);
    const ty = cy + u * 6;
    // The tail's lower end, turned with it: (0, h) turned by `deg` is (-h sin, h cos).
    const reach = tailH / 2 - notchH / 2;
    const nx = tx - reach * Math.sin(rad);
    const ny = ty + reach * Math.cos(rad);
    return [
      k.shape('square', tx - tailW / 2, ty - tailH / 2, tailW, tailH, {
        label: '',
        borderRadius: 'none',
        rotation: deg,
        ...lockedFill(NAVY),
      }),
      k.shape('triangle', nx - tailW / 2, ny - notchH / 2, tailW, notchH, {
        label: '',
        rotation: deg,
        ...lockedFill(PAPER),
      }),
    ];
  });
  const face = d * 0.76;
  const ring = d * 0.66;
  const g = d * 0.34;
  return [
    ...tails,
    k.shape('circle', cx - d / 2, cy - d / 2, d, d, {
      label: '',
      ...lockedFill(GOLD, GOLD_DEEP),
      strokeWidth: 'extra-thick',
      strokeStyle: 'dotted',
    }),
    k.shape('circle', cx - face / 2, cy - face / 2, face, face, { label: '', ...lockedFill(NAVY) }),
    k.shape('circle', cx - ring / 2, cy - ring / 2, ring, ring, {
      label: '',
      fillColor: 'transparent',
      strokeColor: GOLD,
      strokeWidth: 'thin',
    }),
    glyph(k, 'award', cx - g / 2, cy - g / 2, g, GOLD),
  ];
}

// The signatures either side of the seal: a handwritten name over a line, the printed name and the role.
function signatures(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const sigW = W * 0.27;
  const top = H - u * 15;
  const centred = { textAlignX: 'center' } as const;
  return SIGNERS.flatMap((s, i) => {
    const x = i === 0 ? W * 0.06 : W - W * 0.06 - sigW;
    return [
      k.text(x, top, sigW, u * 7, s.hand, {
        ...centred,
        textAlignY: 'bottom',
        textSize: 'lg',
        textScale: 1.05,
        font: HAND,
        textColor: NAVY,
      }),
      panel(k, x, top + u * 7.6, sigW, 1, MUTED, { borderRadius: 'none' }),
      k.text(x, top + u * 8.6, sigW, u * 3.4, s.name, {
        ...centred,
        textSize: 'sm',
        textBold: true,
        textColor: INK,
      }),
      k.text(x, top + u * 11.8, sigW, u * 3.2, s.role, {
        ...centred,
        textSize: 'sm',
        textColor: MUTED,
      }),
    ];
  });
}

export function buildCertificateTemplate(): Element[] {
  const [k] = pageKits(certificatePages());
  const { width: W, height: H } = k!.box;
  const { u } = k!;
  const b = pageMargin(CERTIFICATE_PAGE);
  return [...frame(k!, b), ...body(k!), ...seal(k!, W / 2, H - u * 11, u * 19), ...signatures(k!)];
}
