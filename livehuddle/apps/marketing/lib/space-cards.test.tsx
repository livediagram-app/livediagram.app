import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Element } from '@livehuddle/document';
import { buildTemplate } from '@livehuddle/templates';
import { seatPoints, type SeatedBox } from '@livehuddle/avatar/seats';
import { TEAM_POD, type SpaceSceneSpec } from '@/components/hero-space-cast';
import { HALL, OFFICE } from '@/components/hero-space-places';
import * as spaces from '@/components/feature-art/spaces';
import * as calls from '@/components/feature-art/calls';
import * as notes from '@/components/feature-art/spaces-notes';
import * as life from '@/components/feature-art/space-life';
import {
  HALL_FRONT,
  OFFICE_CORRIDOR,
  OFFICE_DESK,
  OFFICE_DESK_ROWS,
  OFFICE_DESKS,
  OFFICE_MEETING,
  POD_ARRIVALS,
  POD_FLOOR,
  POD_PAD,
  POD_TABLE,
  type Crop,
} from '@/components/feature-art/space-crops';

// The Spaces cards crop the scenes' own room drawings (docs/specs/019-marketing/marketing-site.md "Feature category
// pages"), so a template rebuilt under them moves the room and not the crops. These hold every crop on the pieces it
// is about and every card's cast inside its crop, sat on a real seat or stood on clear floor of the room.

type Box = Element & { x: number; y: number; width: number; height: number; shape?: string };

const SPECS: Record<string, SpaceSceneSpec> = {
  'team-pod': TEAM_POD,
  'virtual-office': OFFICE,
  'all-hands-hall': HALL,
};
const pieces = (spec: SpaceSceneSpec) => buildTemplate(spec.template, 0, 0) as Box[];

// The card frame is about 300 by 96, and a crop is drawn `xMidYMid slice`: the part of it the frame shows.
const FRAME = 300 / 96;
function shown([x, y, w, h]: readonly [number, number, number, number]) {
  if (w / h > FRAME) return { x: x + (w - h * FRAME) / 2, y, w: h * FRAME, h };
  return { x, y: y + (h - w / FRAME) / 2, w, h: w / FRAME };
}

// What a character cannot stand on.
const SOLID = new Set([
  'desk',
  'meeting-table',
  'sofa',
  'chair',
  'bookshelf',
  'coffee-machine',
  'timer',
  'whiteboard',
  'fish-tank',
  'plant',
  'phone-booth',
  'printer',
  'podium',
  'water-cooler',
  'pet-bed',
  'reception-desk',
]);
const inside = (p: { x: number; y: number }, e: Box) =>
  p.x > e.x && p.x < e.x + e.width && p.y > e.y && p.y < e.y + e.height;

// Every card that draws a Space, with where it puts each character.
const CARDS = [spaces, calls, notes, life].flatMap((mod) =>
  Object.entries(mod as Record<string, unknown>)
    .filter(([name, fn]) => name.endsWith('Art') && typeof fn === 'function')
    .map(([name, fn]) => [name, renderToStaticMarkup((fn as () => React.JSX.Element)())] as const)
    .filter(([, html]) => html.includes('preserveAspectRatio="xMidYMid slice"')),
);

describe('the Spaces cards', () => {
  it('finds the cards that crop a Space', () => {
    expect(CARDS.length).toBeGreaterThan(20);
  });

  it.each(CARDS)('%s keeps its cast in the shot, on a seat or on clear floor', (_, html) => {
    const viewBox = html.match(/<svg viewBox="([^"]+)" preserveAspectRatio="xMidYMid slice"/)![1]!;
    const view = shown(viewBox.split(' ').map(Number) as unknown as Crop);
    // A card on paper of its own (the 3D View, the cast lined up) draws no room under its cast.
    const ownPaper = html.includes('fill-(--art-paper)');
    const placed = [
      ...html.matchAll(
        /<g transform="translate\(([-\d.]+) ([-\d.]+)\)"><use href="\/hero\/([a-z-]+)-cast\.svg#([a-z]+)-([a-z0-9-]+)"/g,
      ),
    ];
    for (const [, px, py, id, who, still] of placed) {
      const spec = SPECS[id!]!;
      const member = spec.cast.find((m) => m.name.toLowerCase() === who)!;
      const p = { x: Number(px), y: Number(py) };
      const seated = member.sits === true && still === 'stand';
      const name = `${member.name} (${still})`;
      // The head shows whole, and the shot reaches at least its shoulders.
      expect(p.x, name).toBeGreaterThan(view.x + 20);
      expect(p.x, name).toBeLessThan(view.x + view.w - 20);
      expect(p.y - (seated ? 72 : 90), name).toBeGreaterThanOrEqual(view.y);
      expect(p.y - 50, name).toBeLessThanOrEqual(view.y + view.h);
      if (ownPaper) continue;
      const all = pieces(spec);
      if (seated) {
        const seats = all
          .filter((e) => ['chair', 'desk', 'sofa', 'meeting-table'].includes(e.shape ?? ''))
          .flatMap((e) => seatPoints(e as unknown as SeatedBox));
        expect(
          seats.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 2),
          `${name} sits on a seat`,
        ).toBe(true);
      } else {
        // In a room or the corridors between them: inside the plan's rooms' bounds.
        const rooms = all.filter((e) => e.shape === 'room');
        const plan = {
          x: Math.min(...rooms.map((e) => e.x)),
          y: Math.min(...rooms.map((e) => e.y)),
          width: Math.max(...rooms.map((e) => e.x + e.width)) - Math.min(...rooms.map((e) => e.x)),
          height:
            Math.max(...rooms.map((e) => e.y + e.height)) - Math.min(...rooms.map((e) => e.y)),
        } as Box;
        expect(inside(p, plan), `${name} stands in the plan`).toBe(true);
        const under = all.find((e) => SOLID.has(e.shape ?? '') && inside(p, e));
        expect(under?.shape, `${name} stands on clear floor`).toBeUndefined();
      }
    }
  });
});

// Each crop, its Space and the pieces it is about: each shown across and its top in the shot.
const CROPS: [string, Crop, SpaceSceneSpec, (e: Box) => boolean][] = [
  ['POD_TABLE', POD_TABLE, TEAM_POD, (e) => e.shape === 'meeting-table'],
  ['POD_FLOOR', POD_FLOOR, TEAM_POD, (e) => e.shape === 'avatar-pad'],
  ['POD_PAD', POD_PAD, TEAM_POD, (e) => e.shape === 'avatar-pad'],
  ['POD_ARRIVALS', POD_ARRIVALS, TEAM_POD, (e) => e.shape === 'avatar-pad'],
  ['OFFICE_DESKS', OFFICE_DESKS, OFFICE, (e) => e.shape === 'desk' && e.x < 0 && e.y < -400],
  ['OFFICE_DESK_ROWS', OFFICE_DESK_ROWS, OFFICE, (e) => e.shape === 'desk' && e.x < 0 && e.y < 0],
  ['OFFICE_MEETING', OFFICE_MEETING, OFFICE, (e) => e.shape === 'meeting-table'],
  [
    'OFFICE_CORRIDOR',
    OFFICE_CORRIDOR,
    OFFICE,
    (e) => e.shape === 'door' && Math.abs(e.x) < 100 && e.y < 0,
  ],
  [
    'HALL_FRONT',
    HALL_FRONT,
    HALL,
    (e) => e.shape === 'stage' || (e.shape === 'chair' && e.y < -400),
  ],
];

describe('the Spaces card crops', () => {
  it.each(CROPS)('%s shows the room and the pieces it is about', (_, crop, spec, about) => {
    const view = shown(crop);
    const all = pieces(spec);
    const centre = { x: view.x + view.w / 2, y: view.y + view.h / 2 };
    expect(all.some((e) => e.shape === 'room' && inside(centre, e))).toBe(true);
    for (const e of all.filter(about)) {
      expect(e.x, e.shape).toBeGreaterThanOrEqual(view.x);
      expect(e.x + e.width, e.shape).toBeLessThanOrEqual(view.x + view.w);
      expect(e.y, e.shape).toBeGreaterThanOrEqual(view.y);
      expect(e.y, e.shape).toBeLessThan(view.y + view.h);
    }
    expect(all.some(about)).toBe(true);
  });

  it('singles out a real desk of the Desks room, in the shot', () => {
    const desk = pieces(OFFICE).find(
      (e) =>
        e.shape === 'desk' &&
        Math.abs(e.x - OFFICE_DESK.x) < 1 &&
        Math.abs(e.y - OFFICE_DESK.y) < 1 &&
        e.width === OFFICE_DESK.w &&
        e.height === OFFICE_DESK.h,
    );
    expect(desk).toBeDefined();
  });
});
