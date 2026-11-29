// A Room Sign's lamp in Real 3D (docs/specs/009-elements/screen-and-room-sign.md "Room Sign"): the model is built
// green, and an In Use or Do Not Disturb sign gets its lamp laid over in the status's colour; a free one gets none.
import { describe, expect, it } from 'vitest';
import { createShape, ROOM_SIGN_TONES, type Element } from '@livehuddle/document';
import { lampTone, signLampPlaces } from './sign-lamps';

describe('Room Sign lamps', () => {
  it('colours only a sign that is in use or not to be disturbed', () => {
    expect(lampTone(undefined)).toBeNull();
    expect(lampTone('free')).toBeNull();
    expect(lampTone('in-use')).toBe(ROOM_SIGN_TONES['in-use']);
    expect(lampTone('dnd')).toBe(ROOM_SIGN_TONES.dnd);
  });

  it('places a lamp on each sign, near its left edge, and nothing for other pieces', () => {
    const sign = { ...createShape('room-sign', 100, 40), id: 's' } as Element;
    const desk = { ...createShape('desk', 300, 300), id: 'd' } as Element;
    const places = signLampPlaces([sign, desk]);
    expect(places.map((p) => p.id)).toEqual(['s']);
    const box = sign as unknown as { x: number; width: number };
    expect(places[0]!.lamp.x).toBeGreaterThan(box.x);
    expect(places[0]!.lamp.x).toBeLessThan(box.x + box.width / 2);
    expect(places[0]!.strip.x).toBeLessThan(places[0]!.lamp.x);
  });
});
