import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import type { ImportedPage } from './import';
import { DRAWIO_RULES, drawioSceneReport } from './report';
import type { DrawioReport } from './notes';

// docs/specs/020-import-export/drawio-import.md "The import report": draw.io reports through the
// one import report every importer shares (docs/specs/020-import-export/board-scene.md).

const el = (type: string, extra: Record<string, unknown> = {}) =>
  ({
    id: crypto.randomUUID(),
    type,
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    ...extra,
  }) as unknown as Element;
const page = (elements: Element[]): ImportedPage => ({ tabId: 't', name: 'Page', elements });
const report = (notes: DrawioReport['notes']): DrawioReport => ({
  pages: 2,
  elements: 6,
  notes,
});

describe('drawioSceneReport', () => {
  it('counts what landed across every page in the shared vocabulary', () => {
    const pages = [
      page([el('shape', { shape: 'square' }), el('shape', { shape: 'frame' }), el('arrow')]),
      page([el('text'), el('sticky'), el('image'), el('freehand'), el('table')]),
    ];
    expect(drawioSceneReport(report([]), pages).landed).toEqual({
      shape: 2,
      frame: 1,
      connector: 1,
      text: 1,
      sticky: 1,
      image: 1,
      polyline: 1,
    });
  });

  it('turns each note into a rule, skips apart from changes, in the spec order', () => {
    const r = drawioSceneReport(
      report([
        { kind: 'shape-approximated', count: 3 },
        { kind: 'hidden-skipped', count: 2 },
        { kind: 'group-flattened', count: 1 },
        { kind: 'content-truncated', count: 4 },
      ]),
      [],
    );
    expect(r.degraded).toEqual([
      { rule: DRAWIO_RULES['shape-approximated'], count: 3 },
      { rule: DRAWIO_RULES['group-flattened'], count: 1 },
    ]);
    expect(r.skipped).toEqual([
      { rule: DRAWIO_RULES['hidden-skipped'], count: 2 },
      { rule: DRAWIO_RULES['content-truncated'], count: 4 },
    ]);
  });

  it('names the unmatched stencils in their rule', () => {
    const r = drawioSceneReport(
      report([
        {
          kind: 'shape-unmatched',
          count: 5,
          names: [
            { name: 'router', count: 3 },
            { name: 'switch', count: 2 },
          ],
          moreNames: 1,
        },
      ]),
      [],
    );
    expect(r.degraded).toEqual([
      { rule: `${DRAWIO_RULES['shape-unmatched']} (router ×3, switch ×2, …)`, count: 5 },
    ]);
  });
});
