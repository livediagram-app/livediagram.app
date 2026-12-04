import { describe, expect, it } from 'vitest';
import { applyModelOps, emptyModel, type Model, type Part } from '@livedesign/model-engine';
import { tabModelOps } from './model-frames';
import { pageSummaries } from './pages-summary';

const part = (id: string, over: Partial<Part> = {}): Part => ({
  id,
  shape: 'box',
  size: [20, 20, 20],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});

describe('tabModelOps', () => {
  it('says nothing for the same models, and a model gone', () => {
    const models = { p1: { parts: [part('a')] } };
    expect(tabModelOps({ id: 't', models }, { id: 't', models })).toEqual([]);
    expect(tabModelOps({ id: 't', models }, { id: 't' })).toEqual([
      { kind: 'model', tabId: 't', pageId: 'p1', removed: true },
    ]);
  });

  it('sends a changed model’s ops, leaving an untouched one out', () => {
    const same: Model = { parts: [part('a')] };
    const before = { id: 't', models: { a: same, b: { parts: [part('b')] } } };
    const after = { id: 't', models: { a: same, b: { parts: [part('b', { hole: true })] } } };
    const ops = tabModelOps(before, after);
    expect(ops).toHaveLength(1);
    const op = ops[0]!;
    if (op.kind !== 'model' || 'removed' in op) throw new Error('ops');
    expect(op.pageId).toBe('b');
    expect(applyModelOps(before.models.b, op.ops)).toEqual(after.models.b);
  });

  it('says a new empty model, so a peer holds its plate, but not an unchanged copy', () => {
    expect(tabModelOps({ id: 't' }, { id: 't', models: { p: emptyModel() } })).toEqual([
      { kind: 'model', tabId: 't', pageId: 'p', ops: [] },
    ]);
    expect(
      tabModelOps(
        { id: 't', models: { p: { parts: [] } } },
        { id: 't', models: { p: { parts: [] } } },
      ),
    ).toEqual([]);
  });
});

describe('a model page’s summary', () => {
  it('names its plate and its parts', () => {
    const [page] = pageSummaries({
      elements: [],
      pages: [{ id: 'm', orientation: 'landscape', size: 'model', kind: 'model' }],
      models: {
        m: {
          parts: [
            part('a', { hole: true, group: 'g', name: 'Bore', turn: [0, 0, 45] }),
            part('t', { shape: 'text', text: 'Hi', radius: 1 }),
            part('c', { shape: 'cone', sides: 6, top: 0.5 }),
            part('u', { shape: 'tube', wall: 2 }),
            part('r', { shape: 'torus', thickness: 3 }),
            part('b', { radius: 2 }),
          ],
          plate: 'h2d',
        },
      },
    });
    expect(page!.plate).toBe('h2d');
    expect(page!.plateSize).toMatchObject({ width: 350, depth: 320 });
    expect(page!.parts![0]).toEqual({
      id: 'a',
      shape: 'box',
      size: [20, 20, 20],
      at: [0, 0, 0],
      turn: [0, 0, 45],
      colour: '#3b82f6',
      hole: true,
      group: 'g',
      name: 'Bore',
    });
    expect(page!.parts![1]).toMatchObject({ text: 'Hi' });
    expect(page!.parts![2]).toMatchObject({ sides: 6, top: 0.5 });
    expect(page!.parts![3]).toMatchObject({ wall: 2 });
    expect(page!.parts![4]).toMatchObject({ thickness: 3 });
    expect(page!.parts![5]).toMatchObject({ radius: 2 });
    const [empty] = pageSummaries({
      elements: [],
      pages: [{ id: 'm', orientation: 'landscape', size: 'model', kind: 'model' }],
    });
    expect(empty!.parts).toEqual([]);
    expect(empty!.plate).toBe('bambu');
  });
});
