import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { Model, Part } from '@livedesign/model-engine';
import {
  MODEL_AI_LINES_MAX,
  MODEL_AI_WORDS,
  modelAiLines,
  modelAiModel,
  modelAiPart,
  partWords,
} from './model-ai';

const box = (id: string, extra: Partial<Part> = {}): Part => ({
  id,
  shape: 'box',
  size: [20, 20, 10],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...extra,
});

const OUTLINE = {
  contours: [
    [
      [0, 0],
      [1, 0],
      [1, 1],
    ],
  ],
  fill: 'nonzero' as const,
};

describe('modelAiPart and modelAiModel', () => {
  it('sends a part as an agent reads it, with its face and mesh, never its drawing or mirror', () => {
    const text: Part = {
      ...box('t'),
      shape: 'text',
      text: 'TM',
      font: 'anton',
      flip: true,
      outline: OUTLINE as unknown as Part['outline'],
    };
    expect(modelAiPart(text)).toEqual({
      id: 't',
      shape: 'text',
      size: [20, 20, 10],
      at: [0, 0, 0],
      colour: '#3b82f6',
      text: 'TM',
      font: 'anton',
    });
    expect(modelAiPart({ ...box('m'), shape: 'mesh', mesh: 'abc' })).toMatchObject({
      mesh: 'abc',
    });
    expect(modelAiPart(box('b'))).not.toHaveProperty('font');
  });

  it('names the default plate, and the surface only when the model stores one', () => {
    expect(modelAiModel({ parts: [box('a')] })).toEqual({
      plate: 'bambu',
      parts: [modelAiPart(box('a'))],
    });
    expect(modelAiModel({ parts: [], plate: 'mk4', surface: 'prusa-satin' })).toEqual({
      plate: 'mk4',
      surface: 'prusa-satin',
      parts: [],
    });
  });
});

describe('partWords', () => {
  it('names a part by its shape, its name or its words', () => {
    expect(partWords(box('a'))).toBe('Box');
    expect(partWords(box('a', { name: 'Base' }))).toBe('Box “Base”');
    expect(partWords({ shape: 'text', text: 'Hi' })).toBe('Text “Hi”');
    expect(partWords({ shape: 'text', text: 'Hi', name: 'Sign' })).toBe('Text “Sign”');
  });
});

describe('modelAiLines', () => {
  it('lists parts added, changed and removed, then the plate and surface', () => {
    const before: Model = { parts: [box('a', { name: 'Base' }), box('b')] };
    const after: Model = {
      parts: [
        box('a', { name: 'Base', size: [30, 20, 10], at: [5, 0, 0], hole: true }),
        { ...box('c'), shape: 'cylinder', name: 'Hook' },
      ],
      plate: 'a1mini',
      surface: 'cool',
    };
    expect(modelAiLines(before, after)).toEqual([
      { text: 'Changed Box “Base”: size, place, solid or hole', ok: true },
      { text: 'Added Cylinder “Hook”', ok: true },
      { text: 'Removed Box', ok: true },
      { text: 'Set the plate to Bambu Lab A1 mini', ok: true },
      { text: 'Set the surface to Cool Plate', ok: true },
    ]);
  });

  it('names every aspect a part may change', () => {
    const before = box('a');
    const after: Part = {
      ...box('a'),
      turn: [0, 0, 90],
      colour: '#000000',
      group: 'g',
      name: 'N',
      radius: 2,
    };
    expect(modelAiLines({ parts: [before] }, { parts: [after] })[0]!.text).toBe(
      'Changed Box: turn, colour, group, name, shape settings',
    );
    const text: Part = { ...box('t'), shape: 'text', text: 'A', font: 'anton' };
    expect(
      modelAiLines(
        { parts: [text] },
        { parts: [{ ...text, text: 'B', font: 'bungee', outline: OUTLINE as never }] },
      )[0]!.text,
    ).toBe('Changed Text “A”: text, font');
    const drawing: Part = { ...box('d'), shape: 'outline', outline: OUTLINE as never };
    expect(
      modelAiLines(
        { parts: [drawing] },
        { parts: [{ ...box('d'), outline: OUTLINE as never }] },
      )[0]!.text,
    ).toBe('Changed Drawing: shape, drawing');
  });

  it('says nothing for a model left as it was', () => {
    const model: Model = { parts: [box('a')], plate: 'bambu', surface: 'textured-pei' };
    expect(modelAiLines(model, { parts: [box('a')] })).toEqual([]);
  });

  it('counts the lines past the cap', () => {
    const many = Array.from({ length: 20 }, (_, i) => box(`p${i}`));
    const lines = modelAiLines({ parts: [] }, { parts: many });
    expect(lines).toHaveLength(MODEL_AI_LINES_MAX);
    expect(lines.at(-1)!.text).toBe(`and ${20 - MODEL_AI_LINES_MAX + 1} more changes`);
  });

  it('reads 300 parts in a few milliseconds', () => {
    const parts = Array.from({ length: 300 }, (_, i) => box(`p${i}`));
    const moved = parts.map((p) => ({ ...p, at: [1, 1, 0] as Part['at'] }));
    const ms = cpuMsOf(() => void modelAiLines({ parts }, { parts: moved }));
    expect(ms).toBeLessThan(cpuBudgetMs(50));
  });
});

describe('MODEL_AI_WORDS', () => {
  it('counts the drawings left out', () => {
    expect(MODEL_AI_WORDS.drawingsLost(1)).toBe('1 drawing couldn’t be kept, so it was left out.');
    expect(MODEL_AI_WORDS.drawingsLost(2)).toBe(
      '2 drawings couldn’t be kept, so they were left out.',
    );
  });
});
