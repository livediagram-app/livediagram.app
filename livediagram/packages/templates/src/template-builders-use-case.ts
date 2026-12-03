// The UML use case diagram template (docs/specs/008-canvas/canvas-and-palette.md "Templates"): what Plateful's
// ordering system does for whom, the third UML view of the Plateful app beside the class diagram
// (template-builders-uml.ts) and the state machine.
//
// A solid system boundary holds nine use cases, ovals named verb-first, in three columns: the customer's on the
// left, the shared ones in the middle and the restaurant's and courier's on the right. The actors stand outside it
// as stick figures (the `actor` shape, name under the figure), and the payment provider, a system rather than a
// person, is a «system» box under the boundary. Plain head-less lines are associations; dashed open-headed arrows
// are «include» (always part of the use case they leave) and «extend» (only sometimes, under its condition). A key
// under the boundary's left corner reads the three lines in plain words.
//
// Pure: takes a centre (cx, cy), returns a fresh Element[].

import {
  createArrow,
  createPinnedArrow,
  createShape,
  createText,
  type Anchor,
  type Element,
} from '@livediagram/document';
import { techHeader, TECH_HEADER_H, TECH_MUTED } from './template-builders-technical-kit';

type UseCase = { name: string; col: number; row: number };

const USE_CASES: UseCase[] = [
  { name: 'Browse menus', col: 0, row: 0 },
  { name: 'Place order', col: 0, row: 1 },
  { name: 'Track delivery', col: 0, row: 2 },
  { name: 'Sign in', col: 1, row: 0 },
  { name: 'Apply promo code', col: 1, row: 1 },
  { name: 'Pay for order', col: 1, row: 2 },
  { name: 'Update menu', col: 2, row: 0 },
  { name: 'Accept order', col: 2, row: 1 },
  { name: 'Deliver order', col: 2, row: 2 },
];

// Who takes part in what: [actor, use case, the actor's anchor, the use case's anchor].
const ASSOCIATIONS: [string, string, Anchor, Anchor][] = [
  ['Customer', 'Browse menus', 'e', 'w'],
  ['Customer', 'Place order', 'e', 'w'],
  ['Customer', 'Track delivery', 'e', 'w'],
  ['Restaurant', 'Update menu', 'w', 'e'],
  ['Restaurant', 'Accept order', 'w', 'e'],
  ['Courier', 'Deliver order', 'w', 'e'],
  ['Payment provider', 'Pay for order', 'n', 's'],
];

// The dependencies between use cases: [from, anchor, to, anchor, label]. An «include» points at what is always done
// as part of it; an «extend» points at the use case it sometimes adds to.
const DEPENDENCIES: [string, Anchor, string, Anchor, string][] = [
  ['Place order', 'n', 'Sign in', 'w', '«include»'],
  ['Accept order', 'n', 'Sign in', 'e', '«include»'],
  ['Place order', 's', 'Pay for order', 'w', '«include»'],
  ['Apply promo code', 'w', 'Place order', 'e', '«extend» · code entered'],
];

// [meaning, drawn as a dependency (dashed, open head) rather than a plain association].
const KEY: [string, boolean][] = [
  ['takes part in (association)', false],
  ['always does, as part of it («include»)', true],
  ['sometimes adds to it («extend»)', true],
];

export function buildUseCaseDiagram(cx: number, cy: number): Element[] {
  const ucW = 220;
  const ucH = 90;
  const colPitch = 290;
  const rowPitch = 170;
  const boxPadX = 50;
  const boxPadTop = 70;
  const boxPadBottom = 50;
  const boxW = 2 * colPitch + ucW + 2 * boxPadX;
  const boxH = boxPadTop + 2 * rowPitch + ucH + boxPadBottom;
  const side = 300; // the actors' column either side of the boundary
  const actorW = 140;
  const actorH = 150;
  const headGap = 28;
  const footGap = 48;
  const footH = 150;
  const totalW = side * 2 + boxW;
  const totalH = TECH_HEADER_H + headGap + boxH + footGap + footH;
  const left = cx - totalW / 2;
  const top = cy - totalH / 2;
  const boxL = left + side;
  const boxT = top + TECH_HEADER_H + headGap;
  const boxR = boxL + boxW;
  const boxB = boxT + boxH;
  const ucX = (c: number) => boxL + boxPadX + ucW / 2 + c * colPitch;
  const ucY = (r: number) => boxT + boxPadTop + ucH / 2 + r * rowPitch;

  const elements: Element[] = techHeader(
    left,
    top,
    totalW,
    'Plateful · ordering use cases',
    'Ovals are what the system does, verb first; stick figures are who it does it for. «include» always happens as part of a use case, «extend» only sometimes.',
  );

  elements.push({
    ...createShape('boundary', boxL, boxT),
    width: boxW,
    height: boxH,
    label: 'Plateful ordering system',
    boundaryStyle: 'inset',
    strokeStyle: 'solid',
    iconId: 'smartphone',
  });

  const ids = new Map<string, string>();
  for (const u of USE_CASES) {
    const oval: Element = {
      ...createShape('circle', ucX(u.col) - ucW / 2, ucY(u.row) - ucH / 2),
      width: ucW,
      height: ucH,
      label: u.name,
      textSize: 'md',
      // The use case the rest hang off carries the hero preset, as the class diagram's aggregate root does.
      ...(u.name === 'Place order' ? { colorPreset: 'soft' as const } : {}),
    };
    ids.set(u.name, oval.id);
    elements.push(oval);
  }

  const actor = (name: string, centreX: number, centreY: number) => {
    const figure: Element = {
      ...createShape('actor', centreX - actorW / 2, centreY - actorH / 2),
      width: actorW,
      height: actorH,
      label: name,
      textSize: 'md',
    };
    ids.set(name, figure.id);
    elements.push(figure);
  };
  actor('Customer', boxL - side / 2, ucY(1));
  actor('Restaurant', boxR + side / 2, (ucY(0) + ucY(1)) / 2);
  actor('Courier', boxR + side / 2, ucY(2));

  // The payment provider is another system, so UML draws it as a box stereotyped «system», not a person.
  const providerW = 220;
  const providerH = 76;
  const provider: Element = {
    ...createShape('square', ucX(1) - providerW / 2, boxB + footGap + 20),
    width: providerW,
    height: providerH,
    label: '«system»\nPayment provider',
    textSize: 'md',
    colorPreset: 'outline',
  };
  ids.set('Payment provider', provider.id);
  elements.push(provider);

  for (const [who, what, whoAnchor, whatAnchor] of ASSOCIATIONS) {
    elements.push({
      ...createPinnedArrow(ids.get(who)!, whoAnchor, ids.get(what)!, whatAnchor),
      arrowEnds: 'none',
    });
  }
  for (const [from, fromAnchor, to, toAnchor, label] of DEPENDENCIES) {
    elements.push({
      ...createPinnedArrow(ids.get(from)!, fromAnchor, ids.get(to)!, toAnchor),
      arrowheadShape: 'line',
      arrowheadSize: 'large',
      strokeStyle: 'dashed',
      label,
    });
  }

  // The key, under the boundary's left corner.
  const keyX = boxL;
  const keyTop = boxB + footGap;
  elements.push({
    ...createText(keyX, keyTop),
    width: 300,
    height: 28,
    label: 'Reading the lines',
    textSize: 'sm',
    textBold: true,
    textAlignX: 'left',
  });
  KEY.forEach(([meaning, dependency], i) => {
    const y = keyTop + 44 + i * 32;
    elements.push(
      {
        ...createArrow(keyX, y, keyX + 52, y),
        ...(dependency
          ? {
              arrowheadShape: 'line' as const,
              arrowheadSize: 'large' as const,
              strokeStyle: 'dashed' as const,
            }
          : { arrowEnds: 'none' as const }),
      },
      {
        ...createText(keyX + 66, y - 12),
        width: 300,
        height: 24,
        label: meaning,
        textSize: 'sm',
        textColor: TECH_MUTED,
        textAlignX: 'left',
      },
    );
  });

  return elements;
}
