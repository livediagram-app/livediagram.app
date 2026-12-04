import { describe, expect, it } from 'vitest';
import {
  applyShapeVariant,
  changesType,
  createShape,
  mountedFace,
  pieceVariant,
  POSTER_VARIANTS,
  retypePiece,
  snapToWallFace,
  storesVariant,
  withPosterPicture,
  type Element,
  type ShapeElement,
} from './index';
import { applyParticipantOp } from './participant-content';

// docs/specs/009-elements/poster.md "Sizes": a Poster is placed at one of nine sizes, kept in `variant`, and changes
// size in place from the element menu's Type section, staying centred on its wall spot and flush on the same face.

const room = { ...createShape('room', 0, 0), id: 'r', width: 600, height: 400 } as Element;
const hang = (over: Partial<ShapeElement> = {}) => {
  const p = { ...createShape('poster', 200, 60), id: 'p', ...over } as ShapeElement;
  return snapToWallFace(p, [room, p]);
};
const mid = (el: ShapeElement) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });

describe('Poster sizes', () => {
  it('stores its size, the Medium Portrait (its old default) when absent', () => {
    expect(storesVariant('poster')).toBe(true);
    expect(changesType('poster')).toBe(true);
    const plain = createShape('poster', 0, 0);
    expect(pieceVariant(plain)).toBe('portrait');
    expect(plain.variant).toBeUndefined();
    expect([plain.width, plain.height]).toEqual([56, 76]);
  });

  it('places each size at its box, its orientation its shape, never aspect locked', () => {
    const boxes = Object.fromEntries(
      POSTER_VARIANTS.slice(1).map((v) => {
        const el = applyShapeVariant(createShape('poster', 0, 0), v);
        expect(el.variant).toBe(v);
        expect(el.aspectLocked).toBeUndefined();
        if (v.endsWith('portrait')) expect(el.height).toBeGreaterThan(el.width);
        else if (v.endsWith('landscape')) expect(el.width).toBeGreaterThan(el.height);
        else expect(el.width).toBe(el.height);
        return [v, [el.width, el.height]];
      }),
    );
    expect(boxes).toEqual({
      'small-portrait': [40, 54],
      'large-portrait': [96, 130],
      landscape: [76, 56],
      'small-landscape': [54, 40],
      'large-landscape': [130, 96],
      square: [64, 64],
      'small-square': [44, 44],
      'large-square': [108, 108],
    });
  });

  it('changes size on a back wall keeping its middle along it, its top where it hung and its picture', () => {
    const p = withPosterPicture(hang(), {
      id: 'img_a',
      credit: { text: 'A', sourceUrl: 'https://a.example' },
    });
    const face = mountedFace(p, [room, p])!;
    const wide = retypePiece(p, 'large-landscape', [room, p]);
    expect([wide.width, wide.height]).toEqual([130, 96]);
    expect(wide).toMatchObject({ variant: 'large-landscape', imageId: 'img_a', id: 'p' });
    expect(wide.credit).toEqual(p.credit);
    expect(wide.y).toBe(p.y);
    expect(mid(wide).x).toBe(mid(p).x);
    expect(mountedFace(wide, [room, wide])).toEqual(face);
    // Back to the Medium Portrait clears the variant and gives the old box back.
    const back = retypePiece(wide, 'portrait', [room, wide]);
    expect(back.variant).toBeUndefined();
    expect([back.x, back.y, back.width, back.height]).toEqual([p.x, p.y, 56, 76]);
  });

  it('changes size on a side wall keeping its back flush on the same face and its middle along it', () => {
    for (const x of [8, 560]) {
      const p = hang({ x, y: 160 });
      const face = mountedFace(p, [room, p])!;
      expect(face.vertical).toBe(true);
      const sq = retypePiece(p, 'large-square', [room, p]);
      expect([sq.width, sq.height]).toEqual([108, 108]);
      expect(mid(sq).y).toBe(mid(p).y);
      if (face.dir === 1) expect(sq.x).toBe(p.x);
      else expect(sq.x + sq.width).toBe(p.x + p.width);
      expect(mountedFace(sq, [room, sq])).toEqual(face);
    }
  });

  it('changes nothing for the size it already has', () => {
    const p = applyShapeVariant(hang(), 'small-square');
    expect(retypePiece(p, 'small-square', [room, p])).toBe(p);
  });

  it("is an Editor's: a Participant's change to its size is not written", () => {
    const p = hang();
    const tab = { id: 't', name: 'Office', elements: [room, p] };
    const r = applyParticipantOp(
      tab,
      { kind: 'update', element: retypePiece(p, 'large-landscape', [room, p]) },
      'a'.repeat(32),
    );
    if (r.result === 'applied') expect(r.tab.elements[1]).toEqual(p);
    else expect(r.result).not.toBe('applied');
  });
});
