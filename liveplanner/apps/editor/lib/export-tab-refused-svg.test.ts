// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@liveplanner/project';
import { renderTabToCanvas } from './export-tab';

// An arrow run the browser will not rasterise (an SVG it cannot parse) is skipped, as every other failed piece of a
// PNG or PDF export is, rather than failing the whole export (docs/specs/020-import-export/export-fidelity.md).

beforeEach(() => {
  const ctx = new Proxy(
    {},
    {
      get: (_, key) =>
        key === 'measureText' ? (text: string) => ({ width: text.length * 7 }) : () => undefined,
      set: () => true,
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  // A browser that refuses every SVG asked of it.
  class RefusingImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_value: string) {
      queueMicrotask(() => this.onerror?.());
    }
  }
  vi.stubGlobal('Image', RefusingImage);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('renderTabToCanvas when the browser refuses an SVG', () => {
  it('still finishes the export with an arrow it could not draw', async () => {
    const arrow = {
      id: 'a',
      type: 'arrow',
      from: { kind: 'free', x: 0, y: 0 },
      to: { kind: 'free', x: 100, y: 100 },
      label: 'Next',
    };
    const t = { id: 't', name: 'T', elements: [arrow] } as unknown as Tab;
    await expect(renderTabToCanvas(t, { fontCss: '' })).resolves.toBeDefined();
  });
});
