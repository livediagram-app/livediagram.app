import { afterEach, describe, expect, it } from 'vitest';
import type { Element } from '@livehuddle/document';
import { seatPoints } from '@livehuddle/avatar/seats';
import { setReal3DPicker } from './real-3d-pick';
import { seatTakenHoverText, seatTakenText } from './seat-taken-hover';

// docs/specs/009-elements/chair.md "A taken seat can't be chosen" (Work Tracker 1562): hovering a seat somebody holds
// names them; a free seat, the floor and a piece that seats nobody say nothing.

const sofa = { id: 'sofa', type: 'shape', shape: 'sofa', x: 0, y: 0, width: 136, height: 76 };
const plant = { id: 'plant', type: 'shape', shape: 'plant', x: 300, y: 0, width: 40, height: 40 };
const board = [sofa, plant] as unknown as Element[];
const [left, right] = seatPoints({ ...sofa, shape: 'sofa' });
const sam = {
  name: 'Sam',
  avatar: { x: left!.x, y: left!.y, seatedOn: 'sofa', seat: { index: 0, at: 1, tie: 0.5, of: 2 } },
};
const pickAt = (id: string, point: { x: number; y: number }, z: number | undefined = 30) =>
  setReal3DPicker(() => ({ id, point, ...(z === undefined ? {} : { z }) }));

afterEach(() => setReal3DPicker(null));

describe('seatTakenHoverText', () => {
  it('names who holds the cushion under the pointer', () => {
    pickAt('sofa', left!);
    expect(seatTakenHoverText(0, 0, board, [sam])).toBe('Taken by Sam');
  });

  it('says nothing over the free cushion, a piece that seats nobody, or the floor', () => {
    pickAt('sofa', right!);
    expect(seatTakenHoverText(0, 0, board, [sam])).toBeNull();
    pickAt('plant', { x: 310, y: 10 });
    expect(seatTakenHoverText(0, 0, board, [sam])).toBeNull();
    pickAt('room', left!, undefined);
    expect(seatTakenHoverText(0, 0, board, [sam])).toBeNull();
  });

  it('picks nothing while nobody sits, or when Real 3D is not drawing', () => {
    let picked = 0;
    setReal3DPicker(() => {
      picked++;
      return { id: 'sofa', point: left!, z: 30 };
    });
    expect(seatTakenHoverText(0, 0, board, [{ ...sam, avatar: { x: 0, y: 0 } }])).toBeNull();
    expect(picked).toBe(0);
    setReal3DPicker(null);
    expect(seatTakenHoverText(0, 0, board, [sam])).toBeNull();
  });

  it('reads a sitter on another piece as no claim on this one', () => {
    pickAt('sofa', left!);
    expect(
      seatTakenHoverText(0, 0, board, [{ ...sam, avatar: { ...sam.avatar, seatedOn: 'bench' } }]),
    ).toBeNull();
  });

  it('falls back to Taken for a sitter with no name', () => {
    expect(seatTakenText('  ')).toBe('Taken');
    expect(seatTakenText(' Ana ')).toBe('Taken by Ana');
  });
});
