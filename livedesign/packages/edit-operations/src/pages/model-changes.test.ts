import { describe, expect, it } from 'vitest';
import type { PageChange } from '@livedesign/api-schema';
import { modelOfPage, newModelPage, type Tab } from '@livedesign/design';
import { applyPageChanges } from './page-changes';
import { parsePagesRequest } from './parse';

// docs/specs/032-model/model-pages.md "Agents".

const counter = () => {
  let n = 0;
  return { page: () => `pg-${++n}` };
};
const tabOf = (extra: Partial<Tab> = {}): Tab => ({
  id: 't',
  name: 'T',
  elements: [],
  opensIn: 'pages',
  ...extra,
});
const parse = (pages: unknown[]) => parsePagesRequest({ pages });
const changes = (pages: unknown[]): PageChange[] => {
  const read = parse(pages);
  if ('refusal' in read) throw new Error(read.refusal.message);
  return read.pages;
};

describe('an agent’s model pages', () => {
  it('adds a model page on a fresh tab, then sets its parts and plate', () => {
    const out = applyPageChanges(
      tabOf(),
      changes([
        { op: 'add', kind: 'model', name: 'Hook' },
        {
          op: 'model',
          page: 1,
          plate: 'a1mini',
          parts: [
            { id: 'base', shape: 'box', size: [40, 20, 5], colour: '#E5484D', group: 'g' },
            { shape: 'cylinder', size: [6, 6, 10], at: [0, 0, -1], hole: true, group: 'g' },
            { shape: 'outline', size: [20, 20, 3], path: 'M0 0 H10 V10 H0 Z', at: [30, 0, 0] },
            { shape: 'text', size: [40, 10, 2], text: 'Hi', at: [0, 30, 0] },
          ],
        },
      ]),
      counter(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const page = out.tab.pages![0]!;
    expect(page).toMatchObject({ kind: 'model', name: 'Hook' });
    const model = modelOfPage(out.tab, page.id);
    expect(model.plate).toBe('a1mini');
    expect(model.parts.map((p) => p.shape)).toEqual(['box', 'cylinder', 'outline', 'text']);
    expect(model.parts[0]).toMatchObject({ id: 'base', colour: '#e5484d', group: 'g' });
    expect(model.parts[1]!.hole).toBe(true);
    expect(model.parts[2]!.outline!.contours).toHaveLength(1);
    expect(model.parts[3]!.outline).toBeUndefined();
    expect(out.lines.at(-1)).toBe("Set page 1's model: 4 parts, plate Bambu Lab A1 mini.");
  });

  it('sets a plate surface the printer takes, and refuses one it does not', () => {
    const out = applyPageChanges(
      tabOf(),
      changes([
        { op: 'add', kind: 'model' },
        { op: 'model', page: 1, surface: 'cool' },
      ]),
      counter(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    expect(modelOfPage(out.tab, out.tab.pages![0]!.id).surface).toBe('cool');
    expect(out.lines.at(-1)).toBe("Set page 1's model: surface Cool Plate.");
    const prusa = applyPageChanges(
      out.tab,
      changes([{ op: 'model', page: 1, plate: 'mk4', surface: 'cool' }]),
      counter(),
    );
    expect('refusal' in prusa && prusa.refusal.message).toContain(
      'Prusa MK4 plate has no Cool Plate',
    );
    expect('refusal' in parse([{ op: 'model', page: 1, surface: 'glass' }])).toBe(true);
  });

  it('keeps an imported part an agent sends back, and refuses one it names anew', () => {
    const mesh = 'MMMMMMMMMMMMMMMMMMMMMM';
    const added = applyPageChanges(tabOf(), changes([{ op: 'add', kind: 'model' }]), counter());
    if ('refusal' in added) throw new Error(added.refusal.message);
    const page = added.tab.pages![0]!.id;
    const tab: Tab = {
      ...added.tab,
      models: {
        [page]: {
          parts: [
            { id: 'm', shape: 'mesh', mesh, size: [10, 10, 10], at: [0, 0, 0], colour: '#000000' },
          ],
        },
      },
    };
    const kept = applyPageChanges(
      tab,
      changes([
        {
          op: 'model',
          page: 1,
          parts: [
            { id: 'm', shape: 'mesh', mesh, size: [20, 10, 10], at: [5, 0, 0], colour: '#000000' },
          ],
        },
      ]),
      counter(),
    );
    if ('refusal' in kept) throw new Error(kept.refusal.message);
    expect(modelOfPage(kept.tab, page).parts[0]).toMatchObject({ mesh, size: [20, 10, 10] });
    const made = applyPageChanges(
      tab,
      changes([
        {
          op: 'model',
          page: 1,
          parts: [{ shape: 'mesh', mesh: 'NNNNNNNNNNNNNNNNNNNNNN', size: [10, 10, 10] }],
        },
      ]),
      counter(),
    );
    expect('refusal' in made && made.refusal.message).toContain(
      'names a model this page does not hold',
    );
    expect(
      'refusal' in parse([{ op: 'model', page: 1, parts: [{ shape: 'mesh', size: [1, 1, 1] }] }]),
    ).toBe(true);
  });

  it('refuses a model change on another kind of page, a locked page, or past the limit', () => {
    const logo = tabOf({
      pages: [{ id: 'l', orientation: 'portrait', size: 'logo', kind: 'logo' }],
    });
    const out = applyPageChanges(logo, changes([{ op: 'model', page: 1, parts: [] }]), counter());
    expect('refusal' in out && out.refusal.code).toBe('not_a_model');
    const locked = tabOf({ pages: [{ ...newModelPage('m'), locked: true }] });
    const no = applyPageChanges(
      locked,
      changes([{ op: 'model', page: 'm', plate: 'h2d' }]),
      counter(),
    );
    expect('refusal' in no && no.refusal.code).toBe('page_locked');
    const full = tabOf({ pages: Array.from({ length: 10 }, (_, i) => newModelPage(`m${i}`)) });
    const over = applyPageChanges(full, changes([{ op: 'add', kind: 'model' }]), counter());
    expect('refusal' in over && over.refusal.code).toBe('model_limit');
    const layout = applyPageChanges(
      tabOf({ pages: [newModelPage('m')] }),
      changes([{ op: 'layout', page: 'm', layout: 'x' }]),
      counter(),
    );
    expect('refusal' in layout && layout.refusal.message).toContain('model page takes no layout');
    const bg = applyPageChanges(
      tabOf({ pages: [newModelPage('m')] }),
      changes([{ op: 'set', page: 'm', background: { color: '#000000' } }]),
      counter(),
    );
    expect('refusal' in bg && bg.refusal.message).toContain('A model page has no background');
  });

  it('reads parts strictly, naming what is wrong', () => {
    const refused = (parts: unknown, extra: Record<string, unknown> = {}) => {
      const read = parse([{ op: 'model', page: 1, parts, ...extra }]);
      return 'refusal' in read ? read.refusal.message : 'read';
    };
    expect(refused('x')).toContain('"parts" is a list');
    expect(refused(Array.from({ length: 301 }, () => ({})))).toContain('at most 300 parts');
    expect(refused([5])).toContain('Part 1: a part is an object');
    expect(refused([{ shape: 'box', size: [1, 1, 1], colour: 'red' }])).toContain(
      '"colour" is a hex',
    );
    expect(refused([{ shape: 'box', size: [1, 1, 1], color: '#000000' }])).toContain(
      'takes no "color"',
    );
    expect(refused([{ shape: 'blob', size: [1, 1, 1] }])).toContain('"shape" is one of');
    expect(refused([{ shape: 'box', size: [1, 1] }])).toContain('"size" is three numbers');
    expect(refused([{ shape: 'box', size: [1, 1, 1], at: 'x' }])).toContain(
      '"at" is three numbers',
    );
    expect(refused([{ shape: 'box', size: [1, 1, 1], turn: [1] }])).toContain(
      '"turn" is three numbers',
    );
    expect(refused([{ shape: 'box', size: [1, 1, 1], hole: 'yes' }])).toContain(
      '"hole" is true or false',
    );
    expect(refused([{ shape: 'outline', size: [1, 1, 1] }])).toContain('takes "path"');
    expect(refused([{ shape: 'outline', size: [1, 1, 1], path: 'M0 0 L1 0 Z' }])).toContain(
      'draws nothing closed',
    );
    expect(refused([{ shape: 'box', size: [1, 1, 1], path: 'M0 0' }])).toContain(
      '"path" is a drawing',
    );
    expect(refused([{ shape: 'text', size: [1, 1, 1], text: ' ' }])).toContain('text takes "text"');
    expect(refused([{ shape: 'box', size: [1, 1, 1], mesh: 'M' }])).toContain(
      '"mesh" is an imported model',
    );
    expect(refused([{ shape: 'mesh', size: [1, 1, 1], mesh: '?' }])).toContain('could not be read');
    expect(refused(undefined)).toContain('"model" sets "parts"');
    expect(refused([], { plate: 'x' })).toContain('"plate" is one of');
    expect(refused([], { size: 'x' })).toContain('model takes no "size"');
    // A repeated id is made anew.
    const read = parse([
      {
        op: 'model',
        page: 1,
        parts: [
          { id: 'a', shape: 'box', size: [1, 1, 1], turn: [0, 0, 90] },
          { id: 'a', shape: 'sphere', size: [1, 1, 1] },
        ],
      },
    ]);
    if ('refusal' in read) throw new Error(read.refusal.message);
    const op = read.pages[0] as Extract<PageChange, { op: 'model' }>;
    expect(op.parts![0]!.id).toBe('a');
    expect(op.parts![1]!.id).not.toBe('a');
    expect(op.parts![0]!.turn).toEqual([0, 0, 90]);
  });
});
