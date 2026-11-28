// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createShape, pieceArt, type Element, type ShapeElement } from '@livehuddle/document';
import { signpostFoot, tabPlaces } from '@/lib/wayfinding';
import { RISE } from './models/kit';
import { buildModel } from './models';
import { pieceFrame } from './piece-frame';
import { pieceTones } from './piece-tones';
import { setReal3DPicker } from './real-3d-pick';
import { piecesMesh } from './scene-pieces';
import { setTextRaster, TEXT_RASTER_H, type Raster } from './text-mesh';
import {
  SIGNPOST_ARM_H,
  SIGNPOST_ARM_Z,
  signpostArmAtHeight,
  signpostArmPressedAt,
  signpostArms,
  signpostArmsKey,
} from './signpost-arms';
import { signpostHoverText } from './signpost-hover';
import { pressSignpostArm } from '@/lib/avatar-click-intent';

const shape = (
  kind: Parameters<typeof createShape>[0],
  x: number,
  y: number,
  over: Partial<ShapeElement> = {},
) => ({ ...createShape(kind, x, y), id: `${kind}-${x}-${y}`, ...over }) as ShapeElement;

const post = shape('signpost', 1000, 1000);
const foot = signpostFoot(post);

// A fake raster: each letter a stem the line's middle half tall, so lettering lays real triangles in a test.
function stems(text: string): Raster {
  const width = text.length * 10 + 8;
  const alpha = new Uint8Array(width * TEXT_RASTER_H);
  [...text].forEach((ch, i) => {
    if (ch === ' ') return;
    for (let y = TEXT_RASTER_H / 4; y < (TEXT_RASTER_H * 3) / 4; y++)
      for (let x = 4 + i * 10; x < 10 + i * 10; x++) alpha[y * width + x] = 255;
  });
  return { width, height: TEXT_RASTER_H, alpha };
}

let restore: ReturnType<typeof setTextRaster> | null = null;
afterEach(() => {
  if (restore) setTextRaster(restore);
  restore = null;
  setReal3DPicker(null);
  document.body.innerHTML = '';
});

describe("a signpost's arms", () => {
  it('are the three nearest places, nearest on top, each pointing from the foot at its arrival', () => {
    const board: Element[] = [
      post,
      shape('stage', 1600, 1000, { label: 'Far Stage' }),
      shape('stage', 1300, 900, { label: 'Right' }),
      shape('stage', 500, 950, { label: 'Left' }),
      shape('stage', 1000, 1400, { label: 'Below' }),
    ];
    const places = tabPlaces('t', board);
    const arms = signpostArms(post, places);
    expect(arms).toHaveLength(3);
    const byName = new Map(places.map((p) => [p.name, p] as const));
    for (const arm of arms) {
      const p = places.find((q) => q.id === arm.placeId)!;
      expect(arm.angle).toBeCloseTo(Math.atan2(p.arrival.y - foot.y, p.arrival.x - foot.x));
    }
    const d = (name: string) => {
      const p = byName.get(name)!;
      return Math.hypot(p.arrival.x - foot.x, p.arrival.y - foot.y);
    };
    const dists = arms.map((a) => d(a.name));
    expect(dists).toEqual([...dists].sort((a, b) => a - b));
    expect(arms.map((a) => a.name)).not.toContain('Far Stage');
    // A place to the right points right, one to the left points left.
    const right = arms.find((a) => a.name === 'Right')!;
    expect(Math.cos(right.angle)).toBeGreaterThan(0);
    const left = arms.find((a) => a.name === 'Left');
    if (left) expect(Math.cos(left.angle)).toBeLessThan(0);
  });

  it('name an unnamed place as the Directory does and cut a long name', () => {
    const arms = signpostArms(post, [
      ...tabPlaces('t', [shape('stage', 1200, 1000, { label: '' })]),
      ...tabPlaces('t', [shape('stage', 700, 1000, { label: 'The Very Long Meeting Room' })]),
    ]);
    expect(arms.map((a) => a.name).sort()).toEqual(['Stage 1', 'The Very Lon…']);
  });

  it('are none on a tab with no places', () => {
    expect(signpostArms(post, [])).toEqual([]);
  });

  it('key on names and turns, not on a hair of movement', () => {
    const one = [{ placeId: 'a', name: 'Kitchen', angle: 0.5 }];
    expect(signpostArmsKey(one)).toBe(signpostArmsKey([{ ...one[0]!, angle: 0.501 }]));
    expect(signpostArmsKey(one)).not.toBe(signpostArmsKey([{ ...one[0]!, angle: 0.6 }]));
    expect(signpostArmsKey(one)).not.toBe(signpostArmsKey([{ ...one[0]!, name: 'Lounge' }]));
    expect(signpostArmsKey([])).toBe('');
  });
});

describe('which arm a press is on', () => {
  it('reads each arm from its own height band, top first', () => {
    SIGNPOST_ARM_Z.forEach((z, i) => {
      expect(signpostArmAtHeight(z + SIGNPOST_ARM_H / 2, 3)).toBe(i);
    });
  });

  it('gives the top arm for the post, the cap, the mound or an unknown height', () => {
    expect(signpostArmAtHeight(5, 3)).toBe(0);
    expect(signpostArmAtHeight(82, 3)).toBe(0);
    expect(signpostArmAtHeight(null, 3)).toBe(0);
    expect(signpostArmAtHeight(Number.NaN, 3)).toBe(0);
    // Past the arms there are: the top one.
    expect(signpostArmAtHeight(SIGNPOST_ARM_Z[2] + 4, 2)).toBe(0);
  });

  it('turns a press in the scene into its arm by the risen height it meets', () => {
    setReal3DPicker(() => ({
      id: post.id,
      point: { x: 0, y: 0 },
      z: (SIGNPOST_ARM_Z[1] + 6) * RISE,
    }));
    expect(signpostArmPressedAt(0, 0, post.id)).toBe(1);
    // Another piece in front, or no scene: the top arm.
    expect(signpostArmPressedAt(0, 0, 'other')).toBe(0);
    setReal3DPicker(() => ({ id: post.id, point: { x: 0, y: 0 } }));
    expect(signpostArmPressedAt(0, 0, post.id)).toBe(0);
    setReal3DPicker(null);
    expect(signpostArmPressedAt(0, 0, post.id)).toBe(0);
  });
});

/** The signpost's face as SignpostFace leaves it: a button per board, the first its main one. */
function face(names: readonly string[]): HTMLElement {
  const host = document.createElement('div');
  host.setAttribute('data-element-id', post.id);
  host.setAttribute('data-element-kind', 'signpost');
  names.forEach((name, i) => {
    const b = document.createElement('button');
    b.setAttribute('aria-label', `Walk to ${name}`);
    b.setAttribute('data-signpost-arm', String(i));
    if (i === 0) b.setAttribute('data-piece-main', '');
    host.append(b);
  });
  if (names.length === 0) {
    const span = document.createElement('span');
    span.setAttribute('role', 'img');
    span.setAttribute('aria-label', 'Signpost. No Places Yet: add a room.');
    host.append(span);
  }
  document.body.append(host);
  return host;
}

describe('pressing and hovering an arm', () => {
  it('presses the arm asked for, else the top board, else nothing', () => {
    const host = face(['Kitchen', 'Lounge']);
    const pressed: string[] = [];
    host
      .querySelectorAll('button')
      .forEach((b) =>
        b.addEventListener('click', () => pressed.push(b.getAttribute('aria-label')!)),
      );
    expect(pressSignpostArm(post.id, 1)).toBe(true);
    expect(pressSignpostArm(post.id, 2)).toBe(true);
    expect(pressed).toEqual(['Walk to Lounge', 'Walk to Kitchen']);
    expect(pressSignpostArm('missing', 0)).toBe(false);
  });

  it('says where the hovered arm walks to, or that there are no places yet', () => {
    face(['Kitchen', 'Lounge']);
    setReal3DPicker(() => ({
      id: post.id,
      point: { x: 0, y: 0 },
      z: (SIGNPOST_ARM_Z[1] + 6) * RISE,
    }));
    expect(signpostHoverText(0, 0)).toBe('Walk to Lounge');
    // A blank third board reads as the top one, which a press on it walks to.
    setReal3DPicker(() => ({
      id: post.id,
      point: { x: 0, y: 0 },
      z: (SIGNPOST_ARM_Z[2] + 6) * RISE,
    }));
    expect(signpostHoverText(0, 0)).toBe('Walk to Kitchen');
    setReal3DPicker(() => ({ id: 'nothing', point: { x: 0, y: 0 } }));
    expect(signpostHoverText(0, 0)).toBeNull();
    document.body.innerHTML = '';
    face([]);
    setReal3DPicker(() => ({ id: post.id, point: { x: 0, y: 0 }, z: 10 }));
    expect(signpostHoverText(0, 0)).toBe('No Places Yet: add a room.');
  });
});

describe('the signpost model', () => {
  const build = (arms?: { name: string; angle: number }[]) => {
    const f = pieceFrame(post);
    return buildModel('signpost', {
      f,
      t: pieceTones(pieceArt('signpost'), '#fff', '#94a3b8'),
      seats: [],
      arms,
    });
  };
  const reach = (m: { positions: number[] }, ux: number, uy: number) => {
    let best = -Infinity;
    for (let i = 0; i < m.positions.length; i += 3)
      best = Math.max(best, m.positions[i]! * ux + m.positions[i + 1]! * uy);
    return best;
  };

  it('turns each arm to its angle, its tip reaching past where a blank board ends', () => {
    restore = setTextRaster(stems);
    const blank = build();
    const down = build([{ name: 'Kitchen', angle: Math.PI / 2 }]);
    // Down the canvas the arm reaches its length past a blank board's edge; left, past the board's end.
    expect(reach(down, 0, 1) - reach(blank, 0, 1)).toBeGreaterThan(40);
    const left = build([{ name: 'Kitchen', angle: Math.PI }]);
    expect(reach(left, -1, 0)).toBeGreaterThan(55);
    expect(reach(blank, -1, 0)).toBeLessThanOrEqual(40);
  });

  it('letters the name on both faces of its arm', () => {
    restore = setTextRaster(stems);
    const named = build([{ name: 'Kitchen', angle: 0 }]);
    const unnamed = build([{ name: '', angle: 0 }]);
    // Seven letters, one stem each, two triangles a stem, on two faces.
    expect((named.positions.length - unnamed.positions.length) / 9).toBe(7 * 2 * 2);
    const zs = new Set<number>();
    for (let i = 0; i < named.normals.length; i += 3)
      if (Math.abs(named.normals[i + 1]!) > 0.99) zs.add(Math.sign(named.normals[i + 1]!));
    expect([...zs].sort()).toEqual([-1, 1]);
  });
});

describe('the scene builds a signpost with its arms', () => {
  it('points them round the whole board, even when a drag builds the signpost alone', () => {
    restore = setTextRaster(stems);
    const stage = shape('stage', 1400, 1000, { label: 'Hall' });
    const alone = piecesMesh([post]);
    const withPlaces = piecesMesh([post], [post], [post, stage]);
    expect(withPlaces.positions).not.toEqual(alone.positions);
    // A rename builds it again; the same board hands back the same build.
    const renamed = piecesMesh([post], [post], [post, { ...stage, label: 'Town Hall Two' }]);
    expect(renamed.positions).not.toEqual(withPlaces.positions);
    expect(piecesMesh([post], [post], [post, stage]).positions).toEqual(withPlaces.positions);
  });
});
