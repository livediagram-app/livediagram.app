// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { Element } from '@livehuddle/document';
import { elementAt, onPaintedText, walkPressCounts, walkPressTarget } from './avatar-press-target';

const el = (id: string, over: Record<string, unknown> = {}) =>
  ({
    id,
    type: 'shape',
    shape: 'focus-button',
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    ...over,
  }) as unknown as Element;

describe('elementAt', () => {
  it('finds the topmost box under the point, and null on the bare floor', () => {
    const elements = [el('under', { width: 300, height: 300 }), el('over')];
    expect(elementAt(elements, { x: 50, y: 20 })?.id).toBe('over');
    expect(elementAt(elements, { x: 200, y: 200 })?.id).toBe('under');
    expect(elementAt(elements, { x: 400, y: 400 })).toBeNull();
  });

  it('turns the point into a rotated box', () => {
    const turned = [el('t', { rotation: 90 })];
    // Turned a quarter, the 100 x 40 box stands 40 wide and 100 tall about its centre (50, 20).
    expect(elementAt(turned, { x: 50, y: -20 })?.id).toBe('t');
    expect(elementAt(turned, { x: 5, y: 20 })).toBeNull();
  });

  it('never hits an arrow', () => {
    expect(elementAt([el('a', { type: 'arrow' })], { x: 50, y: 20 })).toBeNull();
  });
});

describe('elementAt with a painted check', () => {
  it('passes a box with nothing drawn at the point down to what is under it', () => {
    const elements = [el('floor', { width: 300, height: 300 }), el('words', { type: 'text' })];
    expect(elementAt(elements, { x: 50, y: 20 }, (e) => e.id !== 'words')?.id).toBe('floor');
  });
});

// jsdom lays nothing out, so Range has no getClientRects: give it one for the test, and take it away after.
function stubRects(rects: DOMRect[]): () => void {
  const proto = Range.prototype as unknown as { getClientRects?: () => DOMRect[] };
  proto.getClientRects = () => rects;
  return () => {
    delete proto.getClientRects;
  };
}

describe('onPaintedText', () => {
  const rect = (left: number, top: number, width: number, height: number) =>
    ({ left, top, right: left + width, bottom: top + height, width, height }) as DOMRect;

  it('is on the words and their small margin, and off the empty run past them', () => {
    const node = document.createElement('div');
    node.setAttribute('data-element-id', 't1');
    node.innerHTML = '<p style="width:1500px">Build it together</p>';
    document.body.appendChild(node);
    const spy = stubRects([rect(100, 100, 200, 20)]);
    expect(onPaintedText('t1', 150, 110)).toBe(true);
    expect(onPaintedText('t1', 304, 110)).toBe(true);
    expect(onPaintedText('t1', 900, 110)).toBe(false);
    spy();
    node.remove();
  });

  it('lets the box stand when there is no node or no layout to read', () => {
    expect(onPaintedText('missing', 0, 0)).toBe(true);
    const node = document.createElement('div');
    node.setAttribute('data-element-id', 't2');
    node.textContent = 'Words';
    document.body.appendChild(node);
    const spy = stubRects([]);
    expect(onPaintedText('t2', 0, 0)).toBe(true);
    spy();
    node.remove();
  });
});

describe('walkPressCounts', () => {
  // QA 2026-11-28: a press on the floor under a Whiteboard (its footprint reaches into the room) opened it.
  const hung = (id: string) => id === 'board';
  it('leaves the floor under a hung piece to the floor', () => {
    expect(walkPressCounts('board', null, hung)).toBe(false);
    expect(walkPressCounts('board', 'room', hung)).toBe(false);
  });
  it('counts a hung piece where the press meets its model, and any standing piece', () => {
    expect(walkPressCounts('board', 'board', hung)).toBe(true);
    expect(walkPressCounts('desk', null, hung)).toBe(true);
  });
});

// Work Tracker 1559 (docs/specs/008-canvas/3d-view.md "Editing in 3D": the model the press meets wins): a Large Screen
// on its stand, its 320 x 200 box reaching over the floor in front of it, with a chair and a rug drawn above it there.
describe('walkPressTarget', () => {
  const screen = el('screen', { shape: 'screen', variant: 'large', width: 320, height: 200 });
  const chair = el('chair', { shape: 'chair', x: 100, y: 120, width: 64, height: 72 });
  const rug = el('rug', { shape: 'rug', x: 0, y: 100, width: 320, height: 160 });
  const board = [screen, rug, chair];
  const all = () => true;

  it('gives the press to the model it met, whatever is drawn above it', () => {
    expect(walkPressTarget(board, { x: 130, y: 150 }, 'screen', all)?.id).toBe('screen');
  });

  it('falls back to the topmost box when it met no model', () => {
    expect(walkPressTarget(board, { x: 130, y: 150 }, null, all)?.id).toBe('chair');
    expect(walkPressTarget(board, { x: 250, y: 150 }, null, all)?.id).toBe('rug');
  });

  it('falls back too when the model met is not on the board, and never hits an arrow', () => {
    expect(walkPressTarget(board, { x: 130, y: 150 }, 'gone', all)?.id).toBe('chair');
    expect(walkPressTarget([el('a', { type: 'arrow' })], { x: 0, y: 0 }, 'a', all)).toBeNull();
  });
});
