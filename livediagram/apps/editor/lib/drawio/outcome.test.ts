import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import { emptyImportImageReport } from '@/lib/import-images';
import type { ImportedPage } from '@livediagram/drawio-import/import';
import { DRAWIO_RULES } from '@livediagram/drawio-import/report';
import { drawioOutcome } from './outcome';
import type { DrawioReport } from '@livediagram/drawio-import/notes';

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

describe('drawioOutcome', () => {
  it('closes quietly when nothing changed and no images came along', () => {
    expect(drawioOutcome(report([]), [page([el('arrow')])])).toEqual({ status: 'done' });
  });

  it('carries the report when something changed', () => {
    const out = drawioOutcome(report([{ kind: 'label-moved', count: 1 }]), [page([el('text')])]);
    expect(out).toMatchObject({
      status: 'done',
      scene: { landed: { text: 1 }, degraded: [{ rule: DRAWIO_RULES['label-moved'], count: 1 }] },
    });
  });

  it('carries the images report when images came along', () => {
    const images = { ...emptyImportImageReport(), imported: 2 };
    expect(drawioOutcome(report([]), [], images)).toMatchObject({ status: 'done', images });
  });
});
