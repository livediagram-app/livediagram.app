// docs/specs/009-elements/team-pieces.md "Focus Light": a light's desk, the colour its sitter's status gives, your
// own seat winning a tie, the Hot Desk's dot, a store that wakes only on a change, and its cost on a big board.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { createShape, type Element } from '@livehuddle/document';
import {
  deskLights,
  deskLightsNow,
  focusLightDesk,
  focusLightOf,
  focusLightPlaces,
  FOCUS_LIGHT_REACH,
  resetDeskLights,
  setDeskLights,
  subscribeDeskLights,
  type Sitter,
} from './focus-lights';

afterEach(() => resetDeskLights());

const at = (
  kind: Parameters<typeof createShape>[0],
  id: string,
  x: number,
  y: number,
): Element => ({
  ...createShape(kind, x, y),
  id,
});
const sitter = (
  name: string,
  seatedOn: string,
  status: Sitter['status'] = null,
  self = false,
): Sitter => ({
  name,
  seatedOn,
  status,
  self,
});

describe('focusLightOf', () => {
  it('is red for focus, dnd, meeting and busy; off for away, lunch and break; green otherwise', () => {
    for (const s of ['focus', 'dnd', 'meeting', 'busy'] as const)
      expect(focusLightOf(s)).toBe('red');
    for (const s of ['away', 'lunch', 'break'] as const) expect(focusLightOf(s)).toBe('off');
    for (const s of ['available', 'help', null, undefined] as const)
      expect(focusLightOf(s)).toBe('green');
  });
});

describe('focusLightDesk', () => {
  const light = { id: 'l', x: 0, y: 0, width: 28, height: 36 };
  it('takes the smallest desk holding the light, else the nearest within reach, else none', () => {
    const big = { id: 'big', x: -100, y: -100, width: 400, height: 400 };
    const small = { id: 'small', x: -10, y: -10, width: 120, height: 112 };
    expect(focusLightDesk(light, [big, small])).toBe('small');
    const near = { id: 'near', x: 14 + FOCUS_LIGHT_REACH - 1, y: 0, width: 50, height: 50 };
    expect(focusLightDesk(light, [near])).toBe('near');
    const far = { id: 'far', x: 14 + FOCUS_LIGHT_REACH + 5, y: 0, width: 50, height: 50 };
    expect(focusLightDesk(light, [far])).toBeNull();
  });
});

describe('deskLights', () => {
  const board = [
    at('desk', 'd1', 0, 0),
    at('focus-light', 'l1', 40, 20),
    at('desk', 'd2', 600, 0),
    at('focus-light', 'l2', 640, 20),
    at('focus-light', 'stray', 2000, 2000),
    at('hot-desk', 'h1', 1200, 0),
  ];
  const places = focusLightPlaces(board);

  it('finds each light its desk and lists the Hot Desks', () => {
    expect(places.lights.get('l1')).toBe('d1');
    expect(places.lights.get('l2')).toBe('d2');
    expect(places.lights.get('stray')).toBeNull();
    expect(places.hotDesks).toEqual(['h1']);
  });

  it("lights by the sitter's status, off with nobody, and the Hot Desk's dot alike", () => {
    const states = deskLights(places, [
      sitter('Priya', 'd1', 'focus'),
      sitter('Jo', 'h1', 'available'),
    ]);
    expect(states.get('l1')).toMatchObject({
      light: 'red',
      who: 'Priya',
      status: 'focus',
      desk: true,
    });
    expect(states.get('l2')).toMatchObject({ light: 'off', who: null, desk: true });
    expect(states.get('stray')).toMatchObject({ light: 'off', desk: false });
    expect(states.get('h1')).toMatchObject({ light: 'green', who: 'Jo' });
  });

  it('lets your own seat win when presence briefly puts two on one desk', () => {
    const states = deskLights(places, [
      sitter('Jo', 'd1', 'available'),
      sitter('Me', 'd1', 'dnd', true),
    ]);
    expect(states.get('l1')).toMatchObject({ who: 'Me', self: true, light: 'red' });
  });

  // A big office: 400 desks each with a light, 400 sitters. Re-read only when someone sits, stands or changes status.
  it('works out a 400-desk board well inside its budget', () => {
    const big: Element[] = [];
    const sitters: Sitter[] = [];
    for (let i = 0; i < 400; i++) {
      const x = (i % 20) * 160;
      const y = Math.floor(i / 20) * 140;
      big.push(at('desk', `d${i}`, x, y), at('focus-light', `l${i}`, x + 40, y + 20));
      sitters.push(sitter(`P${i}`, `d${i}`, i % 3 === 0 ? 'focus' : 'available'));
    }
    const best = Math.min(
      ...[0, 1, 2].map(() => cpuMsOf(() => deskLights(focusLightPlaces(big), sitters))),
    );
    expect(best).toBeLessThan(cpuBudgetMs(25));
  });
});

describe('the lights store', () => {
  it('wakes its readers only when an entry changes, keeping unchanged entries', () => {
    const wake = vi.fn();
    const off = subscribeDeskLights(wake);
    const a = {
      light: 'red' as const,
      who: 'A',
      self: false,
      status: 'focus' as const,
      desk: true,
    };
    setDeskLights(new Map([['l', a]]));
    expect(wake).toHaveBeenCalledTimes(1);
    const kept = deskLightsNow().get('l');
    setDeskLights(new Map([['l', { ...a }]]));
    expect(wake).toHaveBeenCalledTimes(1);
    expect(deskLightsNow().get('l')).toBe(kept);
    setDeskLights(new Map([['l', { ...a, light: 'green', status: 'available' }]]));
    expect(wake).toHaveBeenCalledTimes(2);
    off();
  });
});
