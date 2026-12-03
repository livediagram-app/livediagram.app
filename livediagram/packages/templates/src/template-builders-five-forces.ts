// Porter's Five Forces (docs/specs/008-canvas/canvas-and-palette.md "Templates"): how hard one market is to make
// money in, worked for the café the SWOT and PESTLE scan (Brightside Coffee, weighing a café in York), so the three
// strategy templates tell one story. Competitive Rivalry sits at the centre with the four outside forces around it
// in a plus, each pressing in with a thick arrow. Every force is a tinted panel with a glyph, its name, a rating chip
// worded for the force ("Threat: Medium", "Power: High"), two guiding questions and three findings on stickies. The
// free top corners hold the rating key and the market being judged; a "What it means for us" strip under the plus
// turns the ratings into moves, as the SWOT's "So what?" does.
//
// Pure: takes a centre (cx, cy) and returns a fresh Element[].

import {
  createPinnedArrow,
  createShape,
  createSticky,
  createText,
  type Anchor,
  type Element,
} from '@livediagram/document';
import { PAPER_INK } from '@liveworkspace/template-previews/template-inks';
import { TEMPLATE_CONTENT_LAYER_ID, TEMPLATE_SCAFFOLD_LAYER_ID } from './template-layers';

type Hue = { fill: string; stroke: string; header: string; sticky: { fill: string; text: string } };

const HUES = {
  violet: {
    fill: '#ede9fe',
    stroke: '#c4b5fd',
    header: '#6d28d9',
    sticky: { fill: '#ddd6fe', text: '#2e1065' },
  },
  blue: {
    fill: '#dbeafe',
    stroke: '#93c5fd',
    header: '#1d4ed8',
    sticky: { fill: '#bae6fd', text: '#082f49' },
  },
  green: {
    fill: '#dcfce7',
    stroke: '#86efac',
    header: '#15803d',
    sticky: { fill: '#bbf7d0', text: '#052e16' },
  },
  amber: {
    fill: '#fef3c7',
    stroke: '#f59e0b',
    header: '#b45309',
    sticky: { fill: '#fde68a', text: '#451a03' },
  },
  rose: {
    fill: '#ffe4e6',
    stroke: '#fda4af',
    header: '#be123c',
    sticky: { fill: '#fecdd3', text: '#4c0519' },
  },
} satisfies Record<string, Hue>;

type Rating = 'High' | 'Medium' | 'Low';

// A rating chip's solid fill: the deeper the colour, the harder the force squeezes.
const RATING_FILL: Record<Rating, string> = {
  High: '#be123c',
  Medium: '#b45309',
  Low: '#15803d',
};

const RATING_MEANING: Record<Rating, string> = {
  High: 'Squeezes profit hard: plan around it',
  Medium: 'Real pressure, but we can manage it',
  Low: 'Little threat to profit today',
};

type Force = {
  title: string;
  icon: string;
  hue: keyof typeof HUES;
  // Where it sits in the plus: column and row, 0..2, the centre at (1, 1).
  col: number;
  row: number;
  // What the rating measures, worded for the force ("Threat", "Power", "Intensity").
  measure: string;
  rating: Rating;
  questions: [string, string];
  findings: [string, string, string];
};

const FORCES: Force[] = [
  {
    title: 'Competitive Rivalry',
    icon: 'flame',
    hue: 'rose',
    col: 1,
    row: 1,
    measure: 'Intensity',
    rating: 'High',
    questions: ['How many rivals, and how alike are they?', 'Is the market growing or flat?'],
    findings: [
      '41 cafés within a mile of the Minster',
      'Two coffee chains on the same street',
      'City-centre footfall flat since 2023',
    ],
  },
  {
    title: 'Threat of New Entrants',
    icon: 'user-plus',
    hue: 'violet',
    col: 1,
    row: 0,
    measure: 'Threat',
    rating: 'Medium',
    questions: [
      'How easy is it to open a rival café?',
      'What stands in the way: cost, leases, loyalty?',
    ],
    findings: [
      'A fit-out costs £90k to £150k',
      'Station-quarter leases are nearly all let',
      'A chain can open in under three months',
    ],
  },
  {
    title: 'Bargaining Power of Suppliers',
    icon: 'truck',
    hue: 'blue',
    col: 0,
    row: 1,
    measure: 'Power',
    rating: 'Low',
    questions: ['How many suppliers could we switch to?', 'Can they raise their prices on us?'],
    findings: [
      'We roast our own beans in Leeds',
      'Three dairies deliver to York daily',
      'Oat milk prices up 12% this year',
    ],
  },
  {
    title: 'Bargaining Power of Buyers',
    icon: 'shopping-bag',
    hue: 'green',
    col: 2,
    row: 1,
    measure: 'Power',
    rating: 'High',
    questions: ['How easily can customers go elsewhere?', 'How hard do they push on price?'],
    findings: [
      'A flat white costs £3.40 within 200 m',
      'Switching costs a customer nothing',
      'Students compare deals on apps',
    ],
  },
  {
    title: 'Threat of Substitutes',
    icon: 'refresh-cw',
    hue: 'amber',
    col: 1,
    row: 2,
    measure: 'Threat',
    rating: 'Medium',
    questions: ['What else meets the same need?', 'Is it cheaper, or easier to get?'],
    findings: [
      'Office coffee machines are back',
      'Supermarket cans and pods',
      'Tea rooms are a York institution',
    ],
  },
];

// Each outside force presses on the centre from its own side: [its anchor, the centre's anchor].
const PRESS: Record<string, [Anchor, Anchor]> = {
  '1,0': ['s', 'n'],
  '0,1': ['e', 'w'],
  '2,1': ['w', 'e'],
  '1,2': ['n', 's'],
};

const MOVES: { chip: string; move: string }[] = [
  {
    chip: 'Beat rivalry',
    move: 'Compete on quality, not price: our own-roast beans are the edge no chain can copy.',
  },
  {
    chip: 'Hold buyers',
    move: 'Lock in regulars from day one: the loyalty app and a free tenth cup.',
  },
  {
    chip: 'Block entrants',
    move: 'Sign for the station-quarter site this quarter, before a chain does.',
  },
];

export function buildFiveForces(cx: number, cy: number): Element[] {
  const panelW = 580;
  const pad = 20;
  const headerH = 44;
  const iconSize = 32;
  const chipW = 140;
  const chipH = 30;
  const questionsH = 52;
  const stickyGap = 12;
  const stickyW = (panelW - pad * 2 - stickyGap * 2) / 3;
  const stickyH = 100;
  const panelH = pad + headerH + 6 + questionsH + stickyGap + stickyH + pad;
  const gapX = 100;
  const gapY = 80;
  const titleH = 52;
  const captionH = 30;
  const headGap = 28;
  const stripGap = 48;
  const moveH = 100;
  const stripH = pad + headerH + moveH + pad;
  const totalW = 3 * panelW + 2 * gapX;
  const gridH = 3 * panelH + 2 * gapY;
  const totalH = titleH + captionH + headGap + gridH + stripGap + stripH;
  const x0 = cx - totalW / 2;
  const y0 = cy - totalH / 2;
  const gridTop = y0 + titleH + captionH + headGap;
  const colX = (c: number) => x0 + c * (panelW + gapX);
  const rowY = (r: number) => gridTop + r * (panelH + gapY);
  const muted = '#64748b';

  const scaffold = { layerId: TEMPLATE_SCAFFOLD_LAYER_ID };
  const content = { layerId: TEMPLATE_CONTENT_LAYER_ID };
  const elements: Element[] = [
    {
      ...createText(x0, y0),
      width: totalW,
      height: titleH,
      label: 'Brightside Coffee · Five Forces: York’s café market',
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
        'Rate each force by how hard it squeezes profit, with the evidence on stickies. The arrows carry the pressure to the middle.',
      textSize: 'sm',
      textColor: muted,
      textAlignX: 'left',
      ...scaffold,
    },
  ];

  const ratingChip = (x: number, y: number, w: number, label: string, rating: Rating): Element => ({
    ...createShape('stadium', x, y),
    width: w,
    height: chipH,
    label,
    textSize: 'sm',
    textBold: true,
    fillColor: RATING_FILL[rating],
    strokeColor: RATING_FILL[rating],
    textColor: '#ffffff',
    themeLockFill: true,
  });

  const ids = new Map<string, string>();
  for (const f of FORCES) {
    const hue = HUES[f.hue];
    const centre = f.col === 1 && f.row === 1;
    const x = colX(f.col);
    const y = rowY(f.row);
    const panel: Element = {
      ...createShape('square', x, y),
      width: panelW,
      height: panelH,
      fillColor: hue.fill,
      strokeColor: centre ? hue.header : hue.stroke,
      strokeWidth: centre ? 'thick' : 'thin',
      ...scaffold,
    };
    ids.set(`${f.col},${f.row}`, panel.id);
    const titleX = x + pad + iconSize + 10;
    elements.push(
      panel,
      {
        ...createShape('icon', x + pad, y + pad + (headerH - iconSize) / 2),
        width: iconSize,
        height: iconSize,
        iconId: f.icon,
        strokeColor: hue.header,
        ...scaffold,
      },
      {
        ...createText(titleX, y + pad),
        width: x + panelW - pad - chipW - 10 - titleX,
        height: headerH,
        label: f.title,
        textSize: 'md',
        textBold: true,
        textAlignX: 'left',
        textColor: hue.header,
        ...scaffold,
      },
      {
        ...ratingChip(
          x + panelW - pad - chipW,
          y + pad + (headerH - chipH) / 2,
          chipW,
          `${f.measure}: ${f.rating}`,
          f.rating,
        ),
        ...content,
      },
      {
        ...createText(x + pad, y + pad + headerH + 6),
        width: panelW - pad * 2,
        height: questionsH,
        label: f.questions.join('\n'),
        textSize: 'sm',
        textColor: muted,
        textAlignX: 'left',
        textAlignY: 'top',
        ...scaffold,
      },
    );
    const stickyY = y + pad + headerH + 6 + questionsH + stickyGap;
    f.findings.forEach((finding, i) =>
      elements.push({
        ...createSticky(x + pad + i * (stickyW + stickyGap), stickyY),
        width: stickyW,
        height: stickyH,
        label: finding,
        textSize: 'sm',
        fillColor: hue.sticky.fill,
        textColor: hue.sticky.text,
        ...content,
      }),
    );
  }

  // The four pressures: thick arrows from each outside force into the centre.
  const centreId = ids.get('1,1')!;
  for (const [at, [fromAnchor, toAnchor]] of Object.entries(PRESS)) {
    elements.push({
      ...createPinnedArrow(ids.get(at)!, fromAnchor, centreId, toAnchor),
      strokeWidth: 4,
      strokeColor: '#475569',
      arrowheadSize: 'large',
      ...scaffold,
    });
  }

  // Top left: how to rate a force.
  const keyX = colX(0);
  const keyY = rowY(0);
  elements.push(
    {
      ...createText(keyX, keyY),
      width: panelW,
      height: 36,
      label: 'How to rate a force',
      textSize: 'md',
      textBold: true,
      textAlignX: 'left',
      ...scaffold,
    },
    {
      ...createText(keyX, keyY + 36),
      width: panelW,
      height: 28,
      label: 'Ask how much of the profit it could take from us.',
      textSize: 'sm',
      textColor: muted,
      textAlignX: 'left',
      ...scaffold,
    },
  );
  (['High', 'Medium', 'Low'] as const).forEach((rating, i) => {
    const y = keyY + 80 + i * 46;
    elements.push(
      { ...ratingChip(keyX, y, 110, rating, rating), ...scaffold },
      {
        ...createText(keyX + 126, y),
        width: panelW - 126,
        height: chipH,
        label: RATING_MEANING[rating],
        textSize: 'sm',
        textAlignX: 'left',
        ...scaffold,
      },
    );
  });

  // Top right: the market the forces are judged in, on a paper card.
  const marketX = colX(2);
  const marketY = rowY(0);
  const marketH = 172;
  elements.push(
    {
      ...createShape('square', marketX, marketY + 20),
      width: panelW,
      height: marketH,
      fillColor: '#ffffff',
      strokeColor: '#cbd5e1',
      ...content,
    },
    {
      ...createShape('icon', marketX + pad, marketY + 20 + pad + 4),
      width: iconSize,
      height: iconSize,
      iconId: 'map-pin',
      strokeColor: '#0f172a',
      ...content,
    },
    {
      ...createText(marketX + pad + iconSize + 10, marketY + 20 + pad),
      width: panelW - pad * 2 - iconSize - 10,
      height: 40,
      label: 'The market we are judging',
      textSize: 'md',
      textBold: true,
      textColor: PAPER_INK,
      textAlignX: 'left',
      ...content,
    },
    {
      ...createText(marketX + pad, marketY + 20 + pad + 52),
      width: panelW - pad * 2,
      height: marketH - pad * 2 - 52,
      label:
        'Sit-down and takeaway coffee in York city centre.\n41 cafés, about £38m a year, footfall flat since 2023.\nJudged for Brightside’s first café outside Leeds, spring 2027.',
      textSize: 'sm',
      textColor: PAPER_INK,
      textAlignX: 'left',
      textAlignY: 'top',
      ...content,
    },
  );

  // Under the plus: what it means for us. Neutral paper with a thick border, like the SWOT's "So what?", so it
  // reads as the board's output rather than a sixth force.
  const stripY = gridTop + gridH + stripGap;
  elements.push(
    {
      ...createShape('square', x0, stripY),
      width: totalW,
      height: stripH,
      fillColor: '#f8fafc',
      strokeColor: '#94a3b8',
      strokeWidth: 'thick',
      ...scaffold,
    },
    {
      ...createShape('icon', x0 + pad, stripY + pad + (headerH - iconSize) / 2),
      width: iconSize,
      height: iconSize,
      iconId: 'target',
      strokeColor: '#0f172a',
      ...scaffold,
    },
    {
      ...createText(x0 + pad + iconSize + 12, stripY + pad),
      width: 320,
      height: headerH,
      label: 'What it means for us',
      textSize: 'lg',
      textColor: PAPER_INK,
      textAlignX: 'left',
      ...scaffold,
    },
    {
      ...createText(x0 + pad + iconSize + 12 + 320, stripY + pad),
      width: totalW - pad * 2 - iconSize - 12 - 320,
      height: headerH,
      label: 'Answer the strongest forces first: one move for each.',
      textSize: 'sm',
      textColor: muted,
      textAlignX: 'right',
      ...scaffold,
    },
  );
  const moveGap = 16;
  const moveW = (totalW - pad * 2 - moveGap * (MOVES.length - 1)) / MOVES.length;
  MOVES.forEach((m, i) => {
    const x = x0 + pad + i * (moveW + moveGap);
    const y = stripY + pad + headerH;
    elements.push(
      {
        ...createShape('square', x, y),
        width: moveW,
        height: moveH,
        fillColor: '#ffffff',
        strokeColor: '#cbd5e1',
        ...content,
      },
      {
        ...createShape('stadium', x + 12, y + 12),
        width: 150,
        height: 28,
        label: m.chip,
        textSize: 'sm',
        textBold: true,
        colorPreset: 'bold',
        ...content,
      },
      {
        ...createText(x + 12, y + 48),
        width: moveW - 24,
        height: moveH - 56,
        label: m.move,
        textSize: 'sm',
        textColor: PAPER_INK,
        textAlignX: 'left',
        textAlignY: 'top',
        ...content,
      },
    );
  });

  return elements;
}
