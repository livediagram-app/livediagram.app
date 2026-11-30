import { describe, expect, it } from 'vitest';
import { SHAPE_KINDS } from './index';
import { hasFreeSize, isFixedSizeElement, isSizedByType } from './placed-kinds';

// docs/specs/008-canvas/element-size.md "Scope": every shape kind's answer to "does its settings show Size?", so a new
// kind cannot land without a decision. The owner, 2026-11-30: a Diagram Board's Size "does nothing".

/** Drawn to whatever box they are given: Size shows, the handles resize. */
const FREE = [
  'room',
  'corridor',
  'rug',
  'stage',
  'wall',
  'fence',
  'garden-fence',
  'cubicle-divider',
  'garden-path',
  'road',
  'river',
  'bridge',
  'train-line',
  'grass',
  'pond',
  'swimming-pool',
  'festoon-lights',
  'icon',
  'sticker',
] as const;

/** Sized from the Type section's sizes: no Size section, the handles still resize within the kind's bounds. */
const SIZED_BY_TYPE = [
  'screen',
  'poster',
  'diagram-board',
  'plan-board',
  'docs-board',
  'design-board',
  'knowledge-board',
] as const;

/** Placed at their own footprint, which their drawing and 3D model keep: no Size, no handles. */
const FIXED = [
  'mode-button',
  'portal',
  'chair',
  'avatar-pad',
  'desk',
  'sofa',
  'meeting-table',
  'plant',
  'bookshelf',
  'water-cooler',
  'coffee-machine',
  'office-pod',
  'bar',
  'bar-stool',
  'drinks-cabinet',
  'drinks-fridge',
  'outdoor-plant',
  'tree',
  'notice-board',
  'world-clock',
  'jukebox',
  'ping-pong-table',
  'arcade-machine',
  'fireplace',
  'campfire',
  'bench',
  'picnic-table',
  'hammock',
  'garden-umbrella',
  'fountain',
  'bus-stop',
  'food-truck',
  'pool-table',
  'foosball-table',
  'dartboard',
  'vending-machine',
  'bean-bag',
  'lounge-sofa',
  'reading-nook',
  'printer',
  'copier',
  'lockers',
  'coat-rack',
  'umbrella-stand',
  'fish-tank',
  'kitchen-counter',
  'kitchen-sink',
  'fridge',
  'microwave',
  'kettle',
  'toilet-cubicle',
  'washbasin',
  'hand-dryer',
  'floor-lamp',
  'table-lamp',
  'desk-lamp',
  'street-lamp',
  'lamppost',
  'bollard-light',
  'lantern',
  'garden-torch',
  'pillar',
  'column',
  'car-park',
  'bike-rack',
  'stage-curtains',
  'podium',
  'nap-pod',
  'treadmill',
  'weight-bench',
  'phone-booth',
  'standing-desk',
  'hot-desk',
  'pet-bed',
  'reception-desk',
  'bed',
  'bedside-cabinet',
  'privacy-curtain',
  'drip-stand',
  'wheelchair',
  'calendar-wall',
  'suggestion-box',
  'signpost',
  'photo-wall',
  'focus-light',
  'chess-table',
  'balloons',
  'karaoke-mic',
  'garden-bed',
  'whiteboard',
  'whiteboard-easel',
  'door',
  'window',
  'directory',
  'elevator',
  'stairs',
  'room-sign',
  'timer',
  'stopwatch',
  'focus-button',
] as const;

const shape = (kind: string, extra: Record<string, unknown> = {}) => ({
  type: 'shape',
  shape: kind,
  ...extra,
});

describe('hasFreeSize', () => {
  it('decides every shape kind exactly once', () => {
    const decided = [...FREE, ...SIZED_BY_TYPE, ...FIXED];
    expect(new Set(decided).size).toBe(decided.length);
    expect([...decided].sort()).toEqual([...SHAPE_KINDS].sort());
  });

  it.each(FREE)('offers Size and handles for %s', (kind) => {
    expect(hasFreeSize(shape(kind))).toBe(true);
    expect(isFixedSizeElement(shape(kind))).toBe(false);
  });

  it.each(SIZED_BY_TYPE)('leaves %s to its Type section, keeping its handles', (kind) => {
    expect(isSizedByType(kind)).toBe(true);
    expect(hasFreeSize(shape(kind))).toBe(false);
    expect(isFixedSizeElement(shape(kind))).toBe(false);
  });

  it.each(FIXED)('offers %s neither Size nor handles', (kind) => {
    expect(hasFreeSize(shape(kind))).toBe(false);
    expect(isFixedSizeElement(shape(kind))).toBe(true);
  });

  it('offers Size for a Long Table, which is drawn to its length, but not a TV, which is a Screen size', () => {
    expect(hasFreeSize(shape('meeting-table', { variant: 'long' }))).toBe(true);
    expect(hasFreeSize(shape('screen', { variant: 'tv' }))).toBe(false);
  });

  it('offers Size for every boxed element that is not a shape, and never for one stamped fixedSize', () => {
    for (const type of ['text', 'sticky', 'image', 'link-card'])
      expect(hasFreeSize({ type }), type).toBe(true);
    expect(hasFreeSize(shape('room', { fixedSize: true }))).toBe(false);
  });
});
