import { describe, expect, it, vi } from 'vitest';

vi.mock('./image-result', () => ({
  imageResult: (data: unknown) => ({ content: [], structuredContent: data }),
}));

import { toolsHarness } from './tools-harness';

// The look a call leaves out (docs/specs/011-theme/style-guide.md "The look an agent leaves out"): create_document
// and add_tab dress new tabs from the diagram, explicit choices win, templates keep their design, and add_tab takes
// the document's look.

const harness = toolsHarness;

const c4 = {
  name: 'Context',
  graph: {
    style: 'c4',
    nodes: [
      { id: 'u', label: 'Customer', c4Kind: 'person' },
      { id: 's', label: 'Shop', c4Kind: 'system' },
    ],
    edges: [{ from: 'u', to: 's' }],
  },
};

describe('create_document picks the look', () => {
  it('dresses a C4 graph as architecture and says why', async () => {
    const { call, posted } = harness();
    const answer = await call('create_document', { name: 'Shop', tabs: [c4] });
    expect(posted[0]!.tabs[0]).toMatchObject({
      theme: 'steel',
      finish: 'professional',
      font: 'inter',
    });
    expect(answer.structuredContent.look).toMatch(
      /^architecture \(steel, professional, Inter\): the C4 style.*Change it with style_document/,
    );
  });

  it('keeps every part the call names, a tab’s theme first', async () => {
    const { call, posted } = harness();
    const answer = await call('create_document', {
      name: 'Shop',
      theme: 'ocean',
      font: 'lora',
      tabs: [c4, { ...c4, name: 'Again', theme: 'forest' }],
    });
    expect(posted[0]!.tabs.map((t) => [t.theme, t.finish, t.font])).toEqual([
      ['ocean', 'professional', 'lora'],
      ['forest', 'professional', 'lora'],
    ]);
    expect(answer.structuredContent.look).toMatch(/^architecture \(ocean, professional, Lora\)/);
  });

  it('dresses by a named style without picking, and says nothing', async () => {
    const { call, posted } = harness();
    const answer = await call('create_document', { name: 'Shop', style: 'workshop', tabs: [c4] });
    expect(posted[0]!.tabs[0]).toMatchObject({ theme: 'sand', finish: 'marker' });
    expect(posted[0]!.tabs[0]!.font).toBeUndefined();
    expect(answer.structuredContent.look).toBeUndefined();
  });

  it('leaves a template tab in its own design, and dresses it for a named look', async () => {
    const { call, posted } = harness();
    await call('create_document', { name: 'Plan', tabs: [{ template: 'swot' }] });
    expect(posted[0]!.tabs[0]!.finish).toBeUndefined();
    expect(posted[0]!.tabs[0]!.font).toBeUndefined();
    await call('create_document', {
      name: 'Plan',
      style: 'business',
      tabs: [{ template: 'swot' }],
    });
    expect(posted[1]!.tabs[0]).toMatchObject({ finish: 'professional', font: 'inter' });
  });

  it('refuses an unknown style or font naming the valid ones, before anything is written', async () => {
    const { call, posted } = harness();
    const style = await call('create_document', { name: 'X', style: 'glossy', tabs: [c4] });
    expect(style.content[0]!.text).toMatch(/^Unknown style "glossy"/);
    const font = await call('create_document', { name: 'X', font: 'comic', tabs: [c4] });
    expect(font.content[0]!.text).toMatch(/^Unknown font "comic"/);
    expect(posted).toEqual([]);
  });
});

describe('add_tab takes the document’s look', () => {
  it('matches the first tab’s theme, finish and font without picking', async () => {
    const { call, changesets } = harness({
      id: 't0',
      name: 'Main',
      rev: 1,
      elements: [],
      theme: 'mocha',
      finish: 'sketch',
    });
    const answer = await call('add_tab', { documentId: 'd', ...c4 });
    expect(changesets[0]!.replace).toMatchObject({ theme: 'mocha', finish: 'sketch' });
    expect(changesets[0]!.replace).not.toHaveProperty('font');
    expect(answer.structuredContent.look).toBeUndefined();
  });

  it('picks from the new tab when the document has no look of its own, font included', async () => {
    const { call, changesets } = harness();
    const answer = await call('add_tab', { documentId: 'd', ...c4 });
    expect(changesets[0]!.replace).toMatchObject({
      theme: 'steel',
      finish: 'professional',
      font: 'inter',
    });
    expect(answer.structuredContent.look).toMatch(/^architecture/);
  });

  it('dresses by a named style over the document’s look', async () => {
    const { call, changesets } = harness({
      id: 't0',
      name: 'Main',
      rev: 1,
      elements: [],
      theme: 'mocha',
    });
    await call('add_tab', { documentId: 'd', style: 'mind-map', ...c4 });
    expect(changesets[0]!.replace).toMatchObject({ theme: 'rainbow', finish: 'marker' });
  });
});
