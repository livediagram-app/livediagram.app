import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { templateCardOptions, templatePreviewRoute, templatePreviewSvg } from './template-card';
import type { TemplatePage } from './template-pages';

const Preview = ({ kind }: { kind: string }) =>
  createElement('svg', { viewBox: '0 0 100 50', 'data-kind': kind }, createElement('rect'));
const PAGE: TemplatePage = {
  kind: 'flow',
  title: 'Flowchart',
  line: 'A checkout drawn step by step.',
  categories: [{ id: 'processes', label: 'Processes' }],
  copy: { useFor: 'Mapping a process.', usedBy: 'Analysts.' },
};

describe('templatePreviewSvg', () => {
  it("writes the product's preview as a file of its own", () => {
    expect(templatePreviewSvg(Preview, 'flow')).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50" data-kind="flow"><rect></rect></svg>',
    );
  });
});

describe('templateCardOptions', () => {
  it('names its category and title, its line beneath, its picture beside them at its aspect', () => {
    const card = templateCardOptions(PAGE, Preview);
    expect(card.kicker).toBe('Processes template');
    expect(card.title).toBe('Flowchart');
    expect(card.subtitle).toBe('A checkout drawn step by step.');
    expect(card.art?.aspect).toBe(2);
    expect(card.art?.src.startsWith('data:image/svg+xml,%3Csvg%20xmlns')).toBe(true);
  });

  it('falls back to a plain kicker and no subtitle', () => {
    const card = templateCardOptions({ ...PAGE, categories: [], line: '' }, Preview);
    expect(card.kicker).toBe('Template');
    expect(card.subtitle).toBeUndefined();
  });
});

describe('templatePreviewRoute', () => {
  const route = templatePreviewRoute([PAGE, { ...PAGE, kind: 'swimlane' }], Preview);

  it('builds one file per template page', () => {
    expect(route.generateStaticParams()).toEqual([{ kind: 'flow' }, { kind: 'swimlane' }]);
  });

  it("answers a template's picture as an SVG file", async () => {
    const res = await route.GET(new Request('https://example.test/'), {
      params: Promise.resolve({ kind: 'swimlane' }),
    });
    expect(res.headers.get('Content-Type')).toBe('image/svg+xml');
    expect(await res.text()).toBe(templatePreviewSvg(Preview, 'swimlane'));
  });
});
