import { describe, expect, it } from 'vitest';
import {
  doorOnRoom,
  isFloorShape,
  meetingPieceRoom,
  mountsOnWall,
  notesNewestFirst,
  roomDoorSpan,
  roomWalls,
  roomZones,
  type Element,
} from '@livehuddle/document';
import { buildTemplate } from './build-template';
import { furnishRooms } from './template-office-parts';
import { modelFloorBox } from './template-model-box';

// The wall a room's Door piece stands on (docs/specs/009-elements/office.md "The doorway is a Door"), or 'none'.
function doorSide(
  room: Extract<Element, { type: 'shape' }>,
  els: readonly Element[],
): 'n' | 's' | 'e' | 'w' | 'none' {
  const door = els.find(
    (e): e is Extract<Element, { type: 'shape' }> => e.type === 'shape' && doorOnRoom(e, room),
  );
  if (!door) return 'none';
  const cx = door.x + door.width / 2;
  const cy = door.y + door.height / 2;
  const gaps = {
    n: Math.abs(cy - room.y),
    s: Math.abs(cy - (room.y + room.height)),
    w: Math.abs(cx - room.x),
    e: Math.abs(cx - (room.x + room.width)),
  };
  return (Object.keys(gaps) as (keyof typeof gaps)[]).reduce((a, b) => (gaps[b] < gaps[a] ? b : a));
}

// docs/specs/012-collaboration/virtual-office-template.md
describe('the Virtual Office template', () => {
  const els = buildTemplate('virtual-office', 0, 0);
  const shapes = (kind: string) =>
    els.filter(
      (e): e is Extract<Element, { type: 'shape' }> => e.type === 'shape' && e.shape === kind,
    );

  it('has six named rooms either side of a corridor, every doorway onto it', () => {
    const rooms = shapes('room');
    expect(rooms.map((r) => r.label)).toEqual([
      'Reception',
      'Desks',
      'Meeting Room',
      'Kitchen',
      'Lounge',
      'Focus Room',
    ]);
    const top = Math.min(...rooms.map((r) => r.y));
    for (const r of rooms) expect(doorSide(r, els)).toBe(r.y === top ? 's' : 'n');
  });

  it('lays the floors (rooms, rugs and its Avatar Pad) under everything else', () => {
    const isFloor = (e: Element) => e.type === 'shape' && isFloorShape(e.shape);
    const firstOther = els.findIndex((e) => !isFloor(e));
    const lastFloor = els.reduce((at, e, i) => (isFloor(e) ? i : at), -1);
    expect(lastFloor).toBeLessThan(firstOther);
  });

  it('furnishes them: seven desks, a meeting table, a cooler and a coffee machine, and a way in', () => {
    expect(shapes('desk')).toHaveLength(7);
    expect(shapes('meeting-table')).toHaveLength(1);
    expect(shapes('water-cooler')).toHaveLength(1);
    expect(shapes('coffee-machine')).toHaveLength(1);
    // The way in is an Avatar Pad, where the Walk In button used to be
    // (docs/specs/009-elements/avatar-pad.md "Every Space and blank tab has one").
    expect(shapes('avatar-pad')).toHaveLength(1);
    expect(shapes('mode-button')).toHaveLength(0);
  });

  it('puts every piece inside a room, clear of its walls', () => {
    const rooms = shapes('room');
    for (const e of els) {
      // A Door and a Window stand in the wall itself (docs/specs/009-elements/room-builder.md "Window"); a Room Sign
      // stands beside its room's door (the test below). A microwave or a kettle stands on its counter's worktop, which
      // the counter's place in the room holds (docs/specs/009-elements/office-amenities.md).
      if (
        e.type !== 'shape' ||
        [
          'room',
          'door',
          'window',
          'avatar-pad',
          'sticker',
          'room-sign',
          'microwave',
          'kettle',
        ].includes(e.shape)
      )
        continue;
      // Where it stands in 3D: its model's footprint, a wall piece's back on its wall's face (template-model-box.ts).
      const m = mountsOnWall(e.shape) ? e : modelFloorBox(e);
      const room = rooms.find(
        (r) =>
          m.x >= r.x &&
          m.y >= r.y &&
          m.x + m.width <= r.x + r.width &&
          m.y + m.height <= r.y + r.height,
      );
      expect(room, `${e.shape} at ${e.x},${e.y}`).toBeDefined();
      // Nothing straddles a wall line a character could not then reach past.
      for (const w of roomWalls(room!)) {
        const vertical = w.a.x === w.b.x;
        if (vertical) expect(w.a.x <= m.x || w.a.x >= m.x + m.width).toBe(true);
      }
    }
  });
});

// Walking in through a doorway reaches the room: seating that catches a character the moment its feet enter it sat
// anyone who came in when it stood just inside the door.
// Work Tracker 1076: every room has a reason to walk to it, and the rooms people meet in have a sign to knock at.
describe('the Virtual Office rooms', () => {
  const els = buildTemplate('virtual-office', 0, 0);
  const all = els.filter((e): e is Extract<Element, { type: 'shape' }> => e.type === 'shape');
  const room = (label: string) => all.find((e) => e.shape === 'room' && e.label === label)!;
  const inRoom = (label: string) => {
    const r = room(label);
    return all
      .filter((e) => {
        const m = mountsOnWall(e.shape) ? e : modelFloorBox(e);
        return (
          e.shape !== 'room' &&
          m.x >= r.x &&
          m.y >= r.y &&
          m.x + m.width <= r.x + r.width &&
          m.y + m.height <= r.y + r.height
        );
      })
      .map((e) => e.shape);
  };

  it.each([
    ['Reception', ['reception-desk', 'world-clock']],
    ['Desks', ['desk', 'printer']],
    ['Meeting Room', ['meeting-table', 'screen']],
    ['Kitchen', ['coffee-machine', 'suggestion-box']],
    ['Lounge', ['notice-board', 'jukebox', 'pet-bed']],
    ['Focus Room', ['nap-pod', 'phone-booth']],
  ])('gives the %s its reasons to walk there', (label, kinds) => {
    expect(inRoom(label)).toEqual(expect.arrayContaining(kinds));
  });

  it('signs the Meeting Room and the Focus Room, each sign reading its room', () => {
    const zones = roomZones(els);
    const read = all.filter((e) => e.shape === 'room-sign').map((s) => meetingPieceRoom(s, zones));
    expect(read.sort()).toEqual([room('Meeting Room').id, room('Focus Room').id].sort());
  });

  it('pins the Lounge board with notes on how the office works, signed by no person', () => {
    const board = all.find((e) => e.shape === 'notice-board')!;
    // The face reads them newest first, in the order the template wrote them.
    expect(notesNewestFirst(board.noticeNotes).map((n) => n.title)).toEqual([
      'Welcome to the office',
      'Knock before you go in',
      'Ideas welcome',
      'Make it yours',
    ]);
    for (const n of board.noticeNotes ?? []) expect(n.by).toBe('template');
  });
});

describe('the Virtual Office layout', () => {
  const els = buildTemplate('virtual-office', 0, 0);
  type Box = Element & { x: number; y: number; width: number; height: number };
  const of = (kind: string) =>
    els.filter((e) => e.type === 'shape' && e.shape === kind) as (Box & {
      roomDoor?: 'n' | 's';
      label?: string;
    })[];
  const meets = (a: Box, b: { x: number; y: number; width: number; height: number }) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const SEATS = ['desk', 'sofa', 'chair', 'meeting-table'];

  it('keeps every seat out of the first 80 px inside each doorway', () => {
    for (const room of of('room')) {
      const side = doorSide(room as Extract<Element, { type: 'shape' }>, els) as 'n' | 's';
      const span = roomDoorSpan(room.width, side)!;
      const approach = {
        x: room.x + span[0],
        width: span[1] - span[0],
        y: side === 'n' ? room.y : room.y + room.height - 80,
        height: 80,
      };
      for (const seat of els.filter((e) => e.type === 'shape' && SEATS.includes(e.shape)) as Box[])
        expect(
          meets(seat, approach),
          `${room.label}: ${seat.type === 'shape' ? seat.shape : ''}`,
        ).toBe(false);
    }
  });

  it('never stands one desk over another', () => {
    const desks = of('desk');
    for (const [i, a] of desks.entries())
      for (const b of desks.slice(i + 1))
        expect(meets(a, b), `${a.x},${a.y} / ${b.x},${b.y}`).toBe(false);
  });

  it('puts every sofa on a rug', () => {
    for (const sofa of of('sofa')) expect(of('rug').some((rug) => meets(sofa, rug))).toBe(true);
  });

  it('ends both rows of rooms at the same edge', () => {
    const rooms = of('room');
    const top = Math.min(...rooms.map((r) => r.y));
    const right = (row: typeof rooms) => Math.max(...row.map((r) => r.x + r.width));
    expect(right(rooms.filter((r) => r.y !== top))).toBe(right(rooms.filter((r) => r.y === top)));
  });
});

// docs/specs/012-collaboration/virtual-office-template.md "Spaces"
describe('the space templates', () => {
  const build = (kind: 'coworking-space' | 'team-pod' | 'all-hands-hall') =>
    buildTemplate(kind, 0, 0);
  const count = (els: Element[], shape: string) =>
    els.filter((e) => e.type === 'shape' && e.shape === shape).length;

  it('each lays its floors first and gives a way in, its Avatar Pad', () => {
    for (const kind of ['coworking-space', 'team-pod', 'all-hands-hall'] as const) {
      const els = build(kind);
      const isFloor = (e: Element) => e.type === 'shape' && isFloorShape(e.shape);
      const firstOther = els.findIndex((e) => !isFloor(e));
      expect(els.slice(firstOther).some(isFloor), kind).toBe(false);
      expect(count(els, 'avatar-pad'), kind).toBe(1);
      expect(count(els, 'mode-button'), kind).toBe(0);
    }
  });

  it('opens each booth onto floor wide enough to walk', () => {
    const els = build('coworking-space');
    const rooms = els.filter((e) => e.type === 'shape' && e.shape === 'room') as (Element & {
      x: number;
      y: number;
      width: number;
      height: number;
      label: string;
      roomDoor?: 'n' | 's' | 'e' | 'w';
    })[];
    const walls = rooms.flatMap((r) => roomWalls(r));
    // Distance from a point to a wall segment.
    const dist = (p: { x: number; y: number }, w: (typeof walls)[number]) => {
      const [dx, dy] = [w.b.x - w.a.x, w.b.y - w.a.y];
      const t = Math.max(
        0,
        Math.min(1, ((p.x - w.a.x) * dx + (p.y - w.a.y) * dy) / (dx * dx + dy * dy || 1)),
      );
      return Math.hypot(p.x - (w.a.x + t * dx), p.y - (w.a.y + t * dy));
    };
    for (const booth of rooms.filter((r) => r.label.startsWith('Booth'))) {
      // A step of 60 px out through the doorway, from its middle: clear of every wall by a Tall character's reach.
      const side = doorSide(booth as Extract<Element, { type: 'shape' }>, els) as
        'n' | 's' | 'e' | 'w';
      const step = { n: [0, -60], s: [0, 60], e: [60, 0], w: [-60, 0] }[side];
      const mid = {
        n: { x: booth.x + booth.width / 2, y: booth.y },
        s: { x: booth.x + booth.width / 2, y: booth.y + booth.height },
        e: { x: booth.x + booth.width, y: booth.y + booth.height / 2 },
        w: { x: booth.x, y: booth.y + booth.height / 2 },
      }[side];
      const outside = { x: mid.x + step[0]!, y: mid.y + step[1]! };
      expect(Math.min(...walls.map((w) => dist(outside, w))), booth.label).toBeGreaterThan(24);
    }
  });

  it('gives the coworking space eight desks, two single-seat booths (each a Phone Booth) and a meeting room', () => {
    const els = build('coworking-space');
    expect(count(els, 'desk') + count(els, 'hot-desk')).toBe(8);
    expect(count(els, 'phone-booth')).toBe(2);
    const rooms = els.filter((e) => e.type === 'shape' && e.shape === 'room').map((e) => e.label);
    expect(rooms).toEqual(['Coworking', 'Booth 1', 'Booth 2', 'Meeting Room']);
    // Work Tracker 1076: the meeting room has its Screen and a sign to knock at, the floor a members' board.
    expect(count(els, 'screen')).toBe(1);
    expect(count(els, 'room-sign')).toBe(1);
    expect(count(els, 'notice-board')).toBe(1);
  });

  it('gives the team pod four desks, a table and a timer, and no stickies', () => {
    const els = build('team-pod');
    // Everyone arrives in the middle of the pod, between the desks and the table, never under the plan's bottom edge
    // where the canvas's bottom-right cluster floats in a view from a desk (Work Tracker #580, #601, #584).
    type Box = Element & { x: number; y: number; width: number; height: number };
    const pod = els.find((e) => e.type === 'shape' && e.shape === 'room') as Box;
    const walk = els.find((e) => e.type === 'shape' && e.shape === 'avatar-pad') as Box;
    expect(walk.x).toBeGreaterThan(pod.x);
    expect(walk.x + walk.width).toBeLessThan(pod.x + pod.width);
    expect(walk.y).toBeGreaterThan(pod.y);
    expect(walk.y + walk.height).toBeLessThan(pod.y + pod.height);
    expect(count(els, 'desk')).toBe(4);
    expect(count(els, 'meeting-table')).toBe(1);
    expect(els.filter((e) => e.type === 'sticky' || e.type === 'text')).toEqual([]);
    // Work Tracker 1076: a booth for a call away from the team, the team's clock and the stand-up's timer.
    expect(count(els, 'phone-booth')).toBe(1);
    expect(count(els, 'world-clock')).toBe(1);
    expect(count(els, 'timer')).toBe(1);
    // The Timer stands inside the pod, never outside its wall where the wall hid half of it in 3D (QA, 2026-11-27).
    const timer = els.find((e) => e.type === 'shape' && e.shape === 'timer') as Box;
    expect(timer.x).toBeGreaterThan(pod.x);
    expect(timer.x + timer.width).toBeLessThan(pod.x + pod.width);
    expect(timer.y).toBeGreaterThan(pod.y);
    expect(timer.y + timer.height).toBeLessThan(pod.y + pod.height);
  });

  it('seats thirty-two facing the stage in the all-hands hall, with no Bring Focus', () => {
    const els = build('all-hands-hall');
    const chairs = els.filter((e) => e.type === 'shape' && e.shape === 'chair');
    expect(chairs).toHaveLength(32);
    expect(chairs.every((c) => c.type === 'shape' && c.chairFacing === 's')).toBe(true);
    expect(count(els, 'focus-button')).toBe(0);
    // A real Stage up front, cameras on, inside the hall and clear of the first row; no rug and no "Stage" text
    // (docs/specs/012-collaboration/meeting-rooms-and-stage.md "The stage's way in").
    const stages = els.filter((e) => e.type === 'shape' && e.shape === 'stage') as (Element & {
      x: number;
      y: number;
      width: number;
      height: number;
    })[];
    expect(stages).toHaveLength(1);
    const [stage] = stages;
    expect(stage).toMatchObject({ label: 'Stage', width: 400, height: 160, stageCameras: true });
    expect(stage!.type === 'shape' && stage!.stageSpeakers).toBeFalsy();
    const hall = els.find((e) => e.type === 'shape' && e.shape === 'room') as Element & {
      x: number;
      width: number;
    };
    expect(stage!.x - hall.x).toBe(hall.x + hall.width - (stage!.x + stage!.width));
    const firstRow = Math.min(...chairs.map((c) => (c as { y: number }).y));
    expect(firstRow - (stage!.y + stage!.height)).toBeGreaterThanOrEqual(60);
    expect(count(els, 'rug')).toBe(0);
    expect(els.some((e) => e.type === 'text' && e.label === 'Stage')).toBe(false);
    // No how-to line under the pad: a Space holds no text (docs/specs/002-project-scope/not-in-livehuddle.md "The
    // Write category").
    expect(els.some((e) => e.type === 'text')).toBe(false);
  });
});

describe('furnishRooms', () => {
  it('keeps a piece given one side to its drawing’s proportion', () => {
    const [, rug] = furnishRooms(
      [
        {
          name: 'R',
          x: 0,
          y: 0,
          w: 600,
          h: 400,
          door: 's',
          pieces: [{ kind: 'rug', x: 10, y: 10, w: 400 }],
        },
      ],
      0,
      0,
    ) as (Element & { width: number; height: number })[];
    expect(rug!.width).toBe(400);
    expect(rug!.height).toBe(240);
  });
});
