import { describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import type { Model, Outline, Part } from '@livedesign/model-engine';
import { madeModel, withLetters } from './model-ai-apply';

const LETTERS: Outline = {
  contours: [
    [
      [0, 0],
      [1, 0],
      [1, 0.25],
    ],
  ],
  fill: 'nonzero',
};
const DRAWING: Outline = { ...LETTERS, fill: 'evenodd' };

const part = (id: string, over: Partial<Part> = {}): Part => ({
  id,
  shape: 'box',
  size: [10, 10, 10],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});

const CURRENT: Model = {
  parts: [
    part('base'),
    part('star', { shape: 'outline', outline: DRAWING }),
    part('tm', { shape: 'text', text: 'TM', font: 'anton', outline: LETTERS, flip: true }),
  ],
};

// docs/specs/032-model/model-ai.md "What it may change": a part kept by its id keeps what the AI was not shown.
describe('madeModel', () => {
  it('keeps a kept drawing, a text part’s mirror and its letters while its words and face stand', () => {
    const { model, lost } = madeModel(CURRENT, {
      parts: [
        part('base', { size: [20, 10, 10] }),
        part('star', { shape: 'outline' }),
        part('tm', { shape: 'text', text: 'TM', font: 'anton' }),
      ],
    });
    expect(lost).toBe(0);
    expect(model.parts[0]!.size).toEqual([20, 10, 10]);
    expect(model.parts[1]!.outline).toBe(DRAWING);
    expect(model.parts[2]).toMatchObject({ flip: true, outline: LETTERS });
  });

  it('drops the letters when the words or the face change, keeping the mirror', () => {
    const { model } = madeModel(CURRENT, {
      parts: [part('tm', { shape: 'text', text: 'AB', font: 'anton' })],
    });
    expect(model.parts[0]).toMatchObject({ flip: true, text: 'AB' });
    expect(model.parts[0]!.outline).toBeUndefined();
    const plain = madeModel(
      { parts: [part('t', { shape: 'text', text: 'A', outline: LETTERS })] },
      { parts: [part('t', { shape: 'text', text: 'A', font: 'bungee' })] },
    ).model;
    expect(plain.parts[0]).not.toHaveProperty('flip');
    expect(plain.parts[0]!.outline).toBeUndefined();
  });

  it('keeps a new drawing’s own outline, and leaves out one with nothing to keep', () => {
    const { model, lost } = madeModel(CURRENT, {
      parts: [
        part('new', { shape: 'outline', outline: LETTERS }),
        part('gone', { shape: 'outline' }),
        part('base', { shape: 'outline' }),
        part('fresh', { shape: 'text', text: 'Hi' }),
      ],
    });
    expect(model.parts.map((p) => p.id)).toEqual(['new', 'fresh']);
    expect(lost).toBe(2);
  });

  it('sets the plate and the surface, and leaves the parts when it sends none', () => {
    const { model } = madeModel(CURRENT, { plate: 'mk4', surface: 'prusa-smooth' });
    expect(model.parts).toBe(CURRENT.parts);
    expect(model).toMatchObject({ plate: 'mk4', surface: 'prusa-smooth' });
  });
});

describe('withLetters', () => {
  it('draws each word and face once, reflecting a mirrored part, before the edit', async () => {
    const draw = vi.fn(async () => LETTERS);
    const model: Model = {
      parts: [
        part('a', { shape: 'text', text: 'Hi' }),
        part('b', { shape: 'text', text: 'Hi', flip: true }),
        part('c', { shape: 'text' }),
        part('d', { shape: 'text', text: 'Kept', outline: DRAWING }),
        part('e'),
      ],
    };
    const next = await withLetters(model, draw);
    expect(draw.mock.calls).toEqual([
      ['Hi', undefined],
      ['Text', undefined],
    ]);
    expect(next.parts[0]!.outline).toBe(LETTERS);
    expect(next.parts[1]!.outline!.contours[0]).toEqual([
      [0, 1],
      [1, 1],
      [1, 0.75],
    ]);
    expect(next.parts[2]!.outline).toBe(LETTERS);
    expect(next.parts[3]!.outline).toBe(DRAWING);
    expect(next.parts[4]).toBe(model.parts[4]);
  });

  it('leaves a part whose face fails without letters, and a model with none to draw as it is', async () => {
    const model: Model = { parts: [part('a', { shape: 'text', text: 'Hi' })] };
    expect((await withLetters(model, async () => null)).parts[0]!.outline).toBeUndefined();
    const failing = await withLetters(model, () => Promise.reject(new Error('no face')));
    expect(failing.parts[0]!.outline).toBeUndefined();
    const none: Model = { parts: [part('a')] };
    expect(await withLetters(none, vi.fn())).toBe(none);
  });

  it('makes 300 parts in a few milliseconds', async () => {
    const parts = Array.from({ length: 300 }, (_, i) => part(`p${i}`));
    const ms = await cpuMsOfAsync(async () => {
      const { model } = madeModel(
        { parts },
        { parts: parts.map((p) => ({ ...p, at: [1, 0, 0] as Part['at'] })) },
      );
      await withLetters(model, vi.fn());
    });
    expect(ms).toBeLessThan(cpuBudgetMs(50));
  });
});
