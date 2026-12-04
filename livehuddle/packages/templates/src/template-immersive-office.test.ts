import { describe, expect, it } from 'vitest';
import { doorOnRoom, mountsOnWall, type Element, type ShapeElement } from '@livehuddle/document';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { buildTemplate } from './build-template';
import { template3dFit } from './template-3d-fit';
import { modelFloorBox } from './template-model-box';
import type { TemplateKind } from './templates';

// docs/specs/012-collaboration/immersive-templates.md "Office": what the immersive pass gives each Office Space, by
// room, kind and count, its lamps, and every tab still passing the 3D layout check.

const OFFICE: readonly TemplateKind[] = [
  'virtual-office',
  'coworking-space',
  'team-pod',
  'all-hands-hall',
  'focus-library',
  'interview-suite',
  'client-lounge',
  'document-room',
];

const LAMPS = new Set(['floor-lamp', 'desk-lamp', 'table-lamp', 'focus-light']);

const built = new Map<TemplateKind, ShapeElement[]>();
const shapes = (kind: TemplateKind): ShapeElement[] => {
  if (!built.has(kind))
    built.set(
      kind,
      buildTemplate(kind, 0, 0).filter((e): e is ShapeElement => e.type === 'shape'),
    );
  return built.get(kind)!;
};
const count = (kind: TemplateKind, shape: string, variant?: string) =>
  shapes(kind).filter((e) => e.shape === shape && (variant === undefined || e.variant === variant))
    .length;

// What stands in a room: where its model stands, or a wall piece's drawn box, wholly inside the room's box.
function inRoom(kind: TemplateKind, label: string): string[] {
  const all = shapes(kind);
  const r = all.find((e) => e.shape === 'room' && e.label === label);
  if (!r) throw new Error(`${kind} has no room "${label}"`);
  return all
    .filter((e) => {
      if (e.shape === 'room') return false;
      const m = mountsOnWall(e.shape) ? e : modelFloorBox(e);
      return (
        m.x >= r.x &&
        m.y >= r.y &&
        m.x + m.width <= r.x + r.width &&
        m.y + m.height <= r.y + r.height
      );
    })
    .map((e) => e.shape);
}
const tally = (kinds: string[], shape: string) => kinds.filter((k) => k === shape).length;
const lampsIn = (kind: TemplateKind, label: string) =>
  inRoom(kind, label).filter((k) => LAMPS.has(k)).length;

// The Door on a room's walls, by its type.
function doorVariant(kind: TemplateKind, label: string): string | undefined {
  const all = shapes(kind);
  const r = all.find((e) => e.shape === 'room' && e.label === label)!;
  return all.find((e) => e.shape === 'door' && doorOnRoom(e, r))?.variant;
}

describe('the Virtual Office, immersive', () => {
  const k = 'virtual-office';
  it('greets at a Revolving Door, a Persian Rug, a Floor Lamp and the team on the wall', () => {
    expect(doorVariant(k, 'Reception')).toBe('revolving');
    expect(count(k, 'rug', 'persian')).toBe(1);
    expect(inRoom(k, 'Reception')).toEqual(expect.arrayContaining(['floor-lamp', 'photo-wall']));
  });
  it('lights every desk, plans on the Desks wall, and moves the Jukebox to the Lounge', () => {
    const desks = inRoom(k, 'Desks');
    expect(tally(desks, 'desk')).toBe(6);
    expect(tally(desks, 'focus-light')).toBe(6);
    expect(tally(desks, 'plan-board')).toBe(1);
    expect(tally(desks, 'poster')).toBe(2);
    expect(inRoom(k, 'Lounge')).toEqual(
      expect.arrayContaining(['jukebox', 'chess-table', 'floor-lamp']),
    );
    expect(inRoom(k, 'Focus Room')).not.toContain('jukebox');
  });
  it('gives the Meeting Room a Diagram Board and a Clock, the Kitchen a Calendar Wall, the Focus Room its lamps', () => {
    expect(inRoom(k, 'Meeting Room')).toEqual(
      expect.arrayContaining(['diagram-board', 'world-clock']),
    );
    expect(inRoom(k, 'Kitchen')).toEqual(expect.arrayContaining(['calendar-wall', 'fish-tank']));
    expect(inRoom(k, 'Focus Room')).toEqual(expect.arrayContaining(['desk-lamp', 'focus-light']));
  });
  it('is lit by two Floor Lamps, a Desk Lamp and seven Focus Lights', () => {
    expect(count(k, 'floor-lamp')).toBe(2);
    expect(count(k, 'desk-lamp')).toBe(1);
    expect(count(k, 'focus-light')).toBe(7);
  });
});

describe('the Coworking Space, immersive', () => {
  const k = 'coworking-space';
  it('mixes Hot Desks, Standing Desks and lit desks', () => {
    expect(count(k, 'hot-desk')).toBe(4);
    expect(count(k, 'desk')).toBe(4);
    expect(count(k, 'standing-desk')).toBe(2);
    expect(count(k, 'focus-light')).toBe(6);
  });
  it('has a members’ kitchen, a print corner, a Vending Machine and the entrance pieces', () => {
    for (const kind of [
      'kitchen-counter',
      'coffee-machine',
      'fridge',
      'microwave',
      'vending-machine',
      'printer',
      'copier',
      'directory',
      'coat-rack',
      'umbrella-stand',
      'calendar-wall',
      'reading-nook',
      'diagram-board',
    ])
      expect(count(k, kind), kind).toBeGreaterThanOrEqual(1);
    expect(count(k, 'poster')).toBe(4);
    expect(count(k, 'rug', 'kilim')).toBe(1);
    expect(count(k, 'floor-lamp')).toBe(2);
    expect(inRoom(k, 'Meeting Room')).toContain('diagram-board');
  });
});

describe('the Team Pod, immersive', () => {
  const k = 'team-pod';
  it('stands up at a Plan Board, sketches on a Diagram Board, and lights each desk', () => {
    const pod = inRoom(k, 'Team Pod');
    expect(tally(pod, 'plan-board')).toBe(1);
    expect(tally(pod, 'diagram-board')).toBe(1);
    expect(tally(pod, 'focus-light')).toBe(4);
    expect(tally(pod, 'floor-lamp')).toBe(1);
    expect(tally(pod, 'poster')).toBe(2);
    expect(tally(pod, 'fish-tank')).toBe(1);
    expect(count(k, 'rug', 'round')).toBe(1);
    expect(count(k, 'room-sign')).toBe(0);
  });
});

describe('the All-Hands Hall, immersive', () => {
  const k = 'all-hands-hall';
  it('shows demos on a Cinema Screen and celebrates with Balloons, with no Karaoke Mic', () => {
    expect(count(k, 'screen', 'cinema')).toBe(1);
    expect(count(k, 'balloons')).toBe(2);
    expect(count(k, 'karaoke-mic')).toBe(0);
    const hall = inRoom(k, 'All-Hands');
    expect(tally(hall, 'world-clock')).toBe(1);
    expect(tally(hall, 'poster')).toBe(4);
    expect(tally(hall, 'plant')).toBe(4);
    expect(tally(hall, 'floor-lamp')).toBe(2);
  });
  it('opens through a Double Door onto a Foyer with its welcome', () => {
    expect(doorVariant(k, 'All-Hands')).toBe('double');
    const foyer = inRoom(k, 'Foyer');
    for (const kind of [
      'coat-rack',
      'umbrella-stand',
      'directory',
      'coffee-machine',
      'water-cooler',
      'photo-wall',
    ])
      expect(foyer, kind).toContain(kind);
    expect(tally(foyer, 'floor-lamp')).toBe(2);
  });
});

describe('the Focus Library, immersive', () => {
  const k = 'focus-library';
  it('lights each desk with a Desk Lamp and reads by Floor Lamps on a Persian Rug', () => {
    expect(count(k, 'desk')).toBe(6);
    expect(count(k, 'desk-lamp')).toBe(6);
    expect(count(k, 'floor-lamp')).toBe(2);
    expect(count(k, 'rug', 'persian')).toBe(1);
    expect(count(k, 'bookshelf')).toBe(6);
    for (const kind of ['fish-tank', 'timer', 'world-clock']) expect(count(k, kind), kind).toBe(1);
    expect(count(k, 'poster', 'small-portrait')).toBe(2);
    expect(count(k, 'room-sign')).toBe(0);
  });
});

describe('the Interview Suite, immersive', () => {
  const k = 'interview-suite';
  it('gives each interview room a Diagram Board and a Timer, and the Debrief Room room to grow', () => {
    for (const room of ['Interview 1', 'Interview 2']) {
      expect(tally(inRoom(k, room), 'diagram-board'), room).toBe(1);
      expect(tally(inRoom(k, room), 'timer'), room).toBe(1);
    }
    expect(inRoom(k, 'Interview 1')).toContain('water-cooler');
    expect(inRoom(k, 'Debrief Room')).toContain('diagram-board');
    const rooms = shapes(k).filter((e) => e.shape === 'room');
    const width = (label: string) => rooms.find((r) => r.label === label)!.width;
    expect(width('Debrief Room')).toBeGreaterThan(width('Interview 1') * 1.15);
  });
  it('calms the waiting area with a Fish Tank, lamps, values and the team', () => {
    expect(count(k, 'fish-tank')).toBe(1);
    expect(count(k, 'floor-lamp')).toBe(2);
    expect(count(k, 'poster', 'landscape')).toBe(3);
    for (const kind of ['bookshelf', 'coat-rack', 'photo-wall'])
      expect(count(k, kind), kind).toBe(1);
  });
});

describe('the Client Lounge, immersive', () => {
  const k = 'client-lounge';
  it('dresses every room for the client', () => {
    expect(inRoom(k, 'Boardroom')).toEqual(
      expect.arrayContaining(['diagram-board', 'drinks-cabinet']),
    );
    expect(lampsIn(k, 'Boardroom')).toBe(2);
    expect(inRoom(k, 'Pitch Room')).toEqual(expect.arrayContaining(['plan-board']));
    expect(inRoom(k, 'Quiet Room')).toEqual(expect.arrayContaining(['reading-nook', 'floor-lamp']));
  });
  it('lounges on Persian Rugs by a Fish Tank and the portfolio, lit by seven Floor Lamps', () => {
    expect(count(k, 'rug', 'persian')).toBe(2);
    expect(count(k, 'fish-tank')).toBe(1);
    expect(count(k, 'photo-wall')).toBe(1);
    expect(count(k, 'poster', 'large-landscape')).toBe(2);
    expect(count(k, 'floor-lamp')).toBe(7);
  });
});

describe('the Document Room, immersive', () => {
  const k = 'document-room';
  it('keeps its Screen the hero, with a Diagram Board, a Clock, two Floor Lamps and a Bordered Rug', () => {
    expect(count(k, 'screen')).toBe(1);
    expect(count(k, 'diagram-board', 'small')).toBe(1);
    expect(count(k, 'world-clock')).toBe(1);
    expect(count(k, 'floor-lamp')).toBe(2);
    expect(count(k, 'rug', 'bordered')).toBe(1);
  });
});

// Light indoors: every room someone sits or works in has a lamp, so each Space glows at night.
const LIT: [TemplateKind, string][] = [
  ['virtual-office', 'Reception'],
  ['virtual-office', 'Desks'],
  ['virtual-office', 'Lounge'],
  ['virtual-office', 'Focus Room'],
  ['coworking-space', 'Coworking'],
  ['team-pod', 'Team Pod'],
  ['all-hands-hall', 'All-Hands'],
  ['all-hands-hall', 'Foyer'],
  ['focus-library', 'Library'],
  ['client-lounge', 'Boardroom'],
  ['client-lounge', 'Pitch Room'],
  ['client-lounge', 'Quiet Room'],
  ['document-room', 'Document Room'],
];

it.each(LIT)('lights the %s %s', (kind, room) => {
  expect(lampsIn(kind, room)).toBeGreaterThanOrEqual(1);
});

describe.each(OFFICE)('the %s tab, made for 3D', (kind) => {
  it('passes the layout check, inside a frame budget', () => {
    const els: Element[] = buildTemplate(kind, 0, 0);
    expect(template3dFit(els).map((i) => `[${i.rule}] ${i.message}`)).toEqual([]);
    const ms = cpuMsOf(() => template3dFit(els));
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});
