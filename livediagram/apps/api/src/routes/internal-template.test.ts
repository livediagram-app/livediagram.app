// The template door into livediagram (liveworkspace/docs/specs/004-index/kits.md "The apps' door"; docs/specs/015-api/api.md
// "Internal"): a new canvas from one of its templates, a project kit's part, made through the import door's path with
// source `template`. Every kit part of livediagram names a template this file builds, so a renamed or retired template
// fails here, never in a person's run.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kitPartsOf } from '@liveworkspace/index-client';
import { firstDeck, parseDocumentEnvelope, parseStoredPresentation } from '@livediagram/document';

// The index as the owner reaches it with this app's key: the items it is asked to make.
const { made } = vi.hoisted(() => ({
  made: [] as {
    id: string;
    app: string;
    title?: string;
    folderId?: string | null;
    source?: string;
  }[],
}));
vi.mock('../index-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../index-service')>()),
  indexFor: (_env: unknown, caller: { personId: string }) => ({
    createItem: async (input: (typeof made)[number]) => {
      made.push({ ...input, owner: caller.personId } as (typeof made)[number]);
      return { item: { id: input.id }, grant: {} };
    },
    deleteItem: async () => {},
  }),
}));

import { sqliteD1 } from '../test-sqlite-d1';
import { readDocumentFile } from '../document-room/document-file';
import { handleInternalItems } from './internal-items';
import { templateDocumentFile } from './internal-template';

const KEY = 'index-key';
const OWNER = 'user_ada';
const PARTS = kitPartsOf('livediagram');

beforeEach(() => {
  made.length = 0;
});
afterEach(() => vi.restoreAllMocks());

function arrange() {
  const db = sqliteD1({ INDEX_KEY: KEY });
  const send = (method: string, path: string, body?: unknown) =>
    handleInternalItems(
      new Request(`https://api.test/api/internal/items/${path}`, {
        method,
        headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      db.env,
    );
  return { db, send };
}

const tabsOf = (text: string) => {
  const parsed = parseDocumentEnvelope(text);
  if (!parsed.ok) throw new Error(parsed.failure);
  return parsed.envelope.document.tabs;
};

describe('the template file', () => {
  it('builds every kit part’s template, which the import’s reader takes', () => {
    expect(PARTS.length).toBeGreaterThan(0);
    for (const part of PARTS) {
      const file = templateDocumentFile(part.template, `Apollo ${part.name}`);
      expect(file, part.template).not.toBeNull();
      const tabs = tabsOf(file!);
      expect(tabs.length, part.template).toBeGreaterThan(0);
      // Its scaffold, not a blank tab: an article keeps its words beside the elements, and a plan its cards beside
      // its board, so the file is measured whole.
      expect(tabs[0]!.templateChosen, part.template).toBe(true);
      expect(file!.length, part.template).toBeGreaterThan(1500);
      expect(readDocumentFile(file!).ok, part.template).toBe(true);
    }
  });

  // A presented template arrives with its deck, as /new makes it (presentation-mode.md "Decks a template seeds"): a
  // project kit's Roadmap opened its Present button on nothing.
  it('carries a presented template’s slides, on its tab, and none for a template not presented', () => {
    const parsed = parseDocumentEnvelope(templateDocumentFile('roadmap', 'Apollo Roadmap')!);
    if (!parsed.ok) throw new Error(parsed.failure);
    const { tabs, presentation } = parsed.envelope.document;
    const slides = firstDeck(parseStoredPresentation(presentation ?? null)).slides;
    expect(slides.length).toBeGreaterThan(1);
    const ids = new Set(tabs[0]!.elements.map((el) => el.id));
    for (const slide of slides) {
      expect(slide.tabId).toBe(tabs[0]!.id);
      expect(slide.elementIds.every((id) => ids.has(id))).toBe(true);
    }
    const plain = parseDocumentEnvelope(templateDocumentFile('affinity-map', 'Apollo')!);
    if (!plain.ok) throw new Error(plain.failure);
    expect(plain.envelope.document.presentation ?? null).toBeNull();
  });

  it('has no file for a kind the app has no template of', () => {
    expect(templateDocumentFile('no-such-template', 'Apollo')).toBeNull();
  });
});

describe('POST /api/internal/items/from-template', () => {
  it('makes the owner’s canvas from the template, with source template', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { send } = arrange();
    const part = PARTS[0]!;
    const name = `Apollo ${part.name}`;
    const res = await send('POST', 'from-template', {
      owner: OWNER,
      folderId: 'F1',
      name,
      template: part.template,
    });
    expect(res.status).toBe(201);
    const { id } = await res.json<{ id: string }>();
    expect(made).toEqual([
      { id, app: 'livediagram', title: name, folderId: 'F1', source: 'template', owner: OWNER },
    ]);
    // It is stored, and exports as its own file with the template's tabs.
    const file = await send('GET', `${id}/export?format=file`);
    expect(file.status).toBe(200);
    expect(tabsOf(await file.text()).length).toBe(
      tabsOf(templateDocumentFile(part.template, name)!).length,
    );
  });

  it('stores a presented template’s deck, its slides on the canvas’s own tab', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { send } = arrange();
    const res = await send('POST', 'from-template', {
      owner: OWNER,
      folderId: null,
      name: 'Apollo Roadmap',
      template: 'roadmap',
    });
    expect(res.status).toBe(201);
    const { id } = await res.json<{ id: string }>();
    const parsed = parseDocumentEnvelope(
      await (await send('GET', `${id}/export?format=file`)).text(),
    );
    if (!parsed.ok) throw new Error(parsed.failure);
    const [tab] = parsed.envelope.document.tabs;
    const slides = firstDeck(
      parseStoredPresentation(parsed.envelope.document.presentation ?? null),
    ).slides;
    expect(slides.length).toBeGreaterThan(1);
    expect(slides.every((slide) => slide.tabId === tab!.id)).toBe(true);
  });

  it('answers a kind it has no template of 404, making nothing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { send } = arrange();
    const res = await send('POST', 'from-template', {
      owner: OWNER,
      folderId: null,
      name: 'Apollo',
      template: 'no-such-template',
    });
    expect(res.status).toBe(404);
    expect(made).toEqual([]);
  });
});
