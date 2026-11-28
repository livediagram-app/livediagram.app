// docs/specs/008-canvas/sky-and-weather.md "Time of day".
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { DAY_HOUR, localHour, mixColour, skyLookAt, SKY_KEYS } from './time-of-day';

describe('the time of day', () => {
  it('names each look at its hours', () => {
    expect(skyLookAt(2).name).toBe('night');
    expect(skyLookAt(6.5).name).toBe('morning');
    expect(skyLookAt(12).name).toBe('day');
    expect(skyLookAt(18.5).name).toBe('evening');
    expect(skyLookAt(20).name).toBe('dusk');
    expect(skyLookAt(23).name).toBe('night');
  });

  it('keeps the day exactly the scene’s own light (scene-look.ts)', () => {
    const d = skyLookAt(DAY_HOUR);
    expect(d.sunColour).toBe(0xfff0d8);
    expect(d.sunStrength).toBe(1.75);
    expect(d.sunFrom).toEqual({ x: -620, y: 560, z: 1050 });
    expect(d.skyColour).toBe(0xe4efff);
    expect(d.skyStrength).toBe(2.2);
    expect(d.wash.alpha).toBe(0);
    expect(d.glow).toBe(0);
  });

  it('blends smoothly between keys, never jumping', () => {
    let prev = skyLookAt(0);
    for (let m = 1; m <= 24 * 60; m++) {
      const now = skyLookAt(m / 60);
      expect(Math.abs(now.sunStrength - prev.sunStrength)).toBeLessThan(0.02);
      expect(Math.abs(now.wash.alpha - prev.wash.alpha)).toBeLessThan(0.01);
      prev = now;
    }
  });

  it('lights the lamps after dark and puts the sun low and to the right in the evening', () => {
    expect(skyLookAt(22).glow).toBe(1);
    expect(skyLookAt(19).glow).toBeGreaterThan(0.35);
    expect(skyLookAt(12).glow).toBe(0);
    expect(skyLookAt(18.5).sunFrom.x).toBeGreaterThan(0);
    expect(skyLookAt(6.5).sunFrom.x).toBeLessThan(0);
    expect(skyLookAt(18.5).sunFrom.z).toBeLessThan(skyLookAt(12).sunFrom.z);
  });

  it('wraps any hour and holds day for a nonsense one', () => {
    expect(skyLookAt(26)).toEqual(skyLookAt(2));
    expect(skyLookAt(-1)).toEqual(skyLookAt(23));
    expect(skyLookAt(Number.NaN).name).toBe('day');
  });

  it('reads the local clock in fractional hours', () => {
    expect(localHour(new Date(2026, 0, 1, 14, 30))).toBe(14.5);
  });

  it('mixes colours per channel', () => {
    expect(mixColour(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(mixColour(0xff0000, 0x0000ff, 1)).toBe(0x0000ff);
  });

  it('keys run in order round the clock', () => {
    for (let i = 1; i < SKY_KEYS.length; i++)
      expect(SKY_KEYS[i]!.hour).toBeGreaterThan(SKY_KEYS[i - 1]!.hour);
  });

  it('works out a look cheaply (1,000 within the budget)', () => {
    const ms = cpuMsOf(() => {
      for (let i = 0; i < 1000; i++) skyLookAt((i * 0.037) % 24);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(5));
  });
});
