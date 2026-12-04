// @vitest-environment jsdom

// Embed File (live-embeds.md "Making one"): connected files first, then Recent with the host left out, a pasted
// share link resolved and its code dropped, and the choice handed back with its snapshot. Where the session may
// connect, the role first, and a file the person may share connected one way at it before it is embedded (Work
// Tracker 1375).
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError, type Item } from '@liveworkspace/index-client';
import { configureWorkbench, WORKBENCH_DEFAULTS } from '../../bindings';
import { testBindings } from '../../lib/testing/bindings';
import { LiveEmbedPicker, embedConnects, type LiveEmbedConnect } from './LiveEmbedPicker';

const item = (
  id: string,
  title: string,
  app = 'liveplanner',
  access = 'view',
  sharedVia?: string,
) => ({ id, app, title, updatedAt: 0, lastOpenedAt: 0, access, sharedVia }) as unknown as Item;

let recent: Item[];
let everywhere: Item[];
let client: {
  listItems: ReturnType<typeof vi.fn>;
  getItem: ReturnType<typeof vi.fn>;
  resolveShare: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  everywhere = [
    item('k1', 'Architecture handbook', 'liveknowledge'),
    { ...item('old', 'Architecture archive', 'livediagram'), archivedAt: 5 },
  ];
  recent = [
    item('doc1', 'This document', 'livedocuments'),
    item('p1', 'Roadmap'),
    item('d1', 'Architecture', 'livediagram'),
  ];
  client = {
    // Recent, or Find a File's search: every file whose title has the words.
    listItems: vi.fn(async (query: { view?: string; q?: string }) => ({
      items:
        query.view === 'search'
          ? [...recent, ...everywhere].filter((it) =>
              it.title.toLowerCase().includes(query.q!.toLowerCase()),
            )
          : recent,
      next: null,
    })),
    getItem: vi.fn(async (id: string) => {
      if (id === 'gone') throw new IndexError(404, 'not_found');
      return { item: item(id, id === 'd1' ? 'Architecture' : 'Connected plan') };
    }),
    resolveShare: vi.fn(async () => ({
      item: item('s1', 'Shared design', 'livedesign'),
      level: 'view',
      tabId: null,
    })),
  };
  // No one to ask as: the snapshot has no picture, which the choice leaves out.
  configureWorkbench(WORKBENCH_DEFAULTS);
});

afterEach(() => {
  configureWorkbench(WORKBENCH_DEFAULTS);
});

function open(connectedIds: string[] = [], connect?: LiveEmbedConnect) {
  const onChoose = vi.fn();
  const onClose = vi.fn();
  render(
    <LiveEmbedPicker
      client={client as never}
      hostId="doc1"
      connectedIds={connectedIds}
      connect={connect}
      now={0}
      onChoose={onChoose}
      onClose={onClose}
    />,
  );
  return { onChoose, onClose };
}

type Asked = { view?: string; q?: string; apps?: readonly string[]; limit?: number };
const searches = () =>
  (client.listItems.mock.calls as [Asked][]).filter(([q]) => q.view === 'search').map(([q]) => q);

describe('Find a File (Work Tracker 1427)', () => {
  it('searches every file by name across the apps once typing pauses, in place of Recent', async () => {
    const { onChoose } = open();
    await screen.findByText('Roadmap');
    fireEvent.change(screen.getByLabelText('Find a file'), { target: { value: 'arch' } });
    expect(await screen.findByRole('heading', { name: 'Found' })).toBeTruthy();
    expect(screen.getByText('Architecture handbook')).toBeTruthy();
    expect(screen.queryByText('Architecture archive')).toBeNull();
    const [asked] = searches();
    expect(asked).toMatchObject({ q: 'arch', limit: 20 });
    expect(asked!.apps).toEqual([
      'livediagram',
      'liveplanner',
      'livedocuments',
      'livedesign',
      'liveknowledge',
    ]);
    fireEvent.click(screen.getByText('Architecture handbook'));
    await waitFor(() =>
      expect(onChoose).toHaveBeenCalledWith({
        liveItem: { app: 'liveknowledge', itemId: 'k1' },
        liveName: 'Architecture handbook',
      }),
    );
  });

  it('falls back to Recent, saying so, when the search does not answer', async () => {
    open();
    await screen.findByText('Roadmap');
    client.listItems.mockRejectedValueOnce(new Error('offline'));
    fireEvent.change(screen.getByLabelText('Find a file'), { target: { value: 'road' } });
    expect(
      await screen.findByText('Search did not answer just now: showing your recent files.'),
    ).toBeTruthy();
    expect(screen.getByText('Roadmap')).toBeTruthy();
  });

  it('hands back a choice with no snapshot when the host keeps none (a Screen)', async () => {
    const onChoose = vi.fn();
    render(
      <LiveEmbedPicker
        client={client as never}
        hostId="doc1"
        connectedIds={[]}
        poster={false}
        onChoose={onChoose}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByText('Roadmap'));
    await waitFor(() =>
      expect(onChoose).toHaveBeenCalledWith({
        liveItem: { app: 'liveplanner', itemId: 'p1' },
        liveName: 'Roadmap',
      }),
    );
  });

  it('says when nothing matches, and asks nothing under two characters', async () => {
    open();
    await screen.findByText('Roadmap');
    fireEvent.change(screen.getByLabelText('Find a file'), { target: { value: 'a' } });
    fireEvent.change(screen.getByLabelText('Find a file'), { target: { value: 'zzzz' } });
    expect(await screen.findByText('No file matches “zzzz”')).toBeTruthy();
    expect(searches()).toHaveLength(1);
  });
});

describe('Embed File', () => {
  it('is titled Embed File and asks no role where the session cannot connect', async () => {
    open();
    expect(screen.getByRole('heading', { name: 'Embed File' })).toBeTruthy();
    await screen.findByText('Roadmap');
    expect(screen.queryByText('Role')).toBeNull();
    // With no tab to make, no row says it gets none.
    expect(screen.queryByText(/Embeds with no tab/)).toBeNull();
  });

  it('lists connected files first, then Recent without them or the host', async () => {
    open(['d1', 'gone']);
    const connected = await screen.findByRole('list', { name: 'Connected files' });
    expect(connected.textContent).toContain('Architecture');
    const recentList = await screen.findByRole('list', { name: 'Recent files' });
    expect(recentList.textContent).toContain('Roadmap');
    expect(recentList.textContent).not.toContain('Architecture');
    expect(recentList.textContent).not.toContain('This document');
  });

  it('lists a knowledgebase (Work Tracker 1375) and leaves out a huddle, which serves no frame', async () => {
    recent = [
      ...recent,
      item('k1', 'Team Handbook', 'liveknowledge'),
      item('h1', 'Standup', 'livehuddle'),
    ];
    open();
    const recentList = await screen.findByRole('list', { name: 'Recent files' });
    expect(recentList.textContent).toContain('Team Handbook');
    expect(recentList.textContent).not.toContain('Standup');
  });

  it('chooses a file with one press and closes', async () => {
    const { onChoose, onClose } = open();
    fireEvent.click(await screen.findByText('Roadmap'));
    await waitFor(() => expect(onChoose).toHaveBeenCalled());
    expect(onChoose).toHaveBeenCalledWith({
      liveItem: { app: 'liveplanner', itemId: 'p1' },
      liveName: 'Roadmap',
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('says on the row when a choice fails, and stays open', async () => {
    const { onChoose, onClose } = open();
    onChoose.mockImplementationOnce(() => {
      throw new Error('commit failed');
    });
    fireEvent.click(await screen.findByText('Roadmap'));
    expect(await screen.findByText('That file could not be added. Try again.')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('finds files by name', async () => {
    open();
    await screen.findByText('Roadmap');
    fireEvent.change(screen.getByLabelText('Find a file'), { target: { value: 'arch' } });
    expect(screen.queryByText('Roadmap')).toBeNull();
    expect(screen.getByText('Architecture')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Find a file'), { target: { value: 'zzz' } });
    expect(screen.getByText('No recent file matches “zzz”')).toBeTruthy();
  });

  it('resolves a pasted share link and chooses its file, the code going nowhere', async () => {
    const { onChoose } = open();
    const field = screen.getByLabelText('Share link');
    fireEvent.change(field, {
      target: { value: 'https://www.livedesign.app/design/shared?s=secretcode' },
    });
    fireEvent.click(screen.getByText('Add'));
    await waitFor(() => expect(onChoose).toHaveBeenCalled());
    expect(client.resolveShare).toHaveBeenCalledWith('secretcode');
    expect(JSON.stringify(onChoose.mock.calls)).not.toContain('secretcode');
    expect(onChoose.mock.calls[0]![0]).toMatchObject({
      liveItem: { app: 'livedesign', itemId: 's1' },
    });
  });

  it('says why a pasted link cannot be used', async () => {
    open();
    const field = screen.getByLabelText('Share link');
    fireEvent.change(field, { target: { value: 'https://example.com' } });
    fireEvent.submit(field.closest('form')!);
    expect(await screen.findByText(/Paste a share link from/)).toBeTruthy();
    client.resolveShare.mockResolvedValueOnce({
      item: item('doc1', 'Me', 'livedocuments'),
      level: 'view',
      tabId: null,
    });
    fireEvent.change(field, {
      target: { value: 'https://www.livedocuments.app/document/shared?s=self' },
    });
    fireEvent.submit(field.closest('form')!);
    expect(await screen.findByText('This is the file you are in.', { selector: 'p' })).toBeTruthy();
  });

  it('offers Try Again when Recent does not load, and says when there is nothing', async () => {
    client.listItems.mockRejectedValueOnce(new Error('offline'));
    open();
    fireEvent.click(await screen.findByText('Try Again'));
    expect(await screen.findByText('Roadmap')).toBeTruthy();
  });

  it('says when there are no recent files', async () => {
    recent = [];
    open();
    expect(await screen.findByText('No recent files yet')).toBeTruthy();
  });
});

describe("Embed File's role", () => {
  const made = { connection: { id: 'c1', app: 'liveplanner', itemId: 'p1' }, name: 'Roadmap' };
  let connectClient: {
    makeConnection: ReturnType<typeof vi.fn>;
    takeBackConnection: ReturnType<typeof vi.fn>;
  };
  let addTab: ReturnType<typeof vi.fn>;
  const connectOf = (connected: [string, string][] = []): LiveEmbedConnect => ({
    hostKind: 'canvas',
    connected: new Map(connected),
    grant: async () => 'grant-1',
    newTabId: () => 'tab-new',
    addTab: addTab as never,
    client: connectClient as never,
  });

  beforeEach(() => {
    connectClient = {
      makeConnection: vi.fn(async () => made),
      takeBackConnection: vi.fn(async () => undefined),
    };
    addTab = vi.fn(async () => undefined);
    // Roadmap is the person's own (they may share it); Architecture reached through a link.
    recent = [
      item('p1', 'Roadmap', 'liveplanner', 'edit'),
      item('d1', 'Architecture', 'livediagram', 'edit', 'share'),
    ];
  });

  it('asks the role first, Editor chosen, and says what it means', async () => {
    open([], connectOf());
    expect(screen.getByText('Role')).toBeTruthy();
    const editor = screen.getByRole('radio', { name: 'Editor' });
    expect(editor.getAttribute('aria-checked')).toBe('true');
    expect(
      screen.getByText(
        'Anyone who can open this canvas can edit the file you embed, through its tab. The embed itself is read-only.',
      ),
    ).toBeTruthy();
  });

  it('connects a file the person may share at the chosen role, then embeds it', async () => {
    const { onChoose, onClose } = open([], connectOf());
    fireEvent.click(screen.getByRole('radio', { name: 'Viewer' }));
    fireEvent.click(await screen.findByText('Roadmap'));
    await waitFor(() => expect(onChoose).toHaveBeenCalled());
    expect(connectClient.makeConnection).toHaveBeenCalledWith(
      'doc1',
      { targetId: 'p1', tabId: 'tab-new', level: 'view', both: false },
      'grant-1',
    );
    expect(addTab).toHaveBeenCalledWith(made, 'tab-new');
    expect(onChoose.mock.calls[0]![0]).toMatchObject({
      liveItem: { app: 'liveplanner', itemId: 'p1' },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('embeds a file the person may not share with no tab, saying so on its row', async () => {
    const { onChoose } = open([], connectOf());
    const row = (await screen.findByText('Architecture')).closest('button')!;
    expect(row.textContent).toContain('Embeds with no tab');
    fireEvent.click(row);
    await waitFor(() => expect(onChoose).toHaveBeenCalled());
    expect(connectClient.makeConnection).not.toHaveBeenCalled();
  });

  it('embeds a file already connected without a second connection', async () => {
    const { onChoose } = open(['p1'], connectOf([['p1', 'tab-p1']]));
    fireEvent.click(await screen.findByText('Connected plan'));
    await waitFor(() => expect(onChoose).toHaveBeenCalled());
    expect(connectClient.makeConnection).not.toHaveBeenCalled();
  });

  it('says why on the row when connecting fails, and embeds nothing', async () => {
    connectClient.makeConnection.mockRejectedValueOnce(new IndexError(409, 'connection_limit'));
    const { onChoose, onClose } = open([], connectOf());
    fireEvent.click(await screen.findByText('Roadmap'));
    await waitFor(() => expect(connectClient.makeConnection).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
    expect(onChoose).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says the index is out of reach when no grant is held', async () => {
    const { onChoose } = open([], { ...connectOf(), grant: async () => null });
    fireEvent.click(await screen.findByText('Roadmap'));
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
    expect(onChoose).not.toHaveBeenCalled();
    expect(connectClient.makeConnection).not.toHaveBeenCalled();
  });

  it('connects only what the person may share, not yet connected, at a role its app offers', () => {
    const mine = { id: 'p1', app: 'liveplanner', access: 'edit' } as unknown as Item;
    const linked = { ...mine, sharedVia: 'share' } as unknown as Item;
    expect(embedConnects(mine, undefined, 'edit')).toBe(false);
    expect(embedConnects(mine, { connected: new Map() }, 'edit')).toBe(true);
    expect(embedConnects(mine, { connected: new Map([['p1', 't']]) }, 'edit')).toBe(false);
    expect(embedConnects(linked, { connected: new Map() }, 'edit')).toBe(false);
  });
});

// Choosing a tab (live-embeds.md "Choosing a tab"): a row opens in place to its file's tabs, read with the person's
// own token; a tab embeds the file there, Fixed when readers may not switch.
describe('Choose a tab', () => {
  function tabsAnswer(tabs: { id: string; name: string }[] | 'fail') {
    configureWorkbench(
      testBindings({
        api: { ...WORKBENCH_DEFAULTS.api, currentBearer: () => Promise.resolve('at-ada') },
      }),
    );
    vi.stubGlobal(
      'fetch',
      // The tabs route answers; anything else (the snapshot's preview) has nothing.
      vi.fn(async (url: string | URL) =>
        !String(url).endsWith('/tabs')
          ? new Response(null, { status: 404 })
          : tabs === 'fail'
            ? new Response(null, { status: 500 })
            : Response.json({ tabs }),
      ),
    );
  }
  afterEach(() => vi.unstubAllGlobals());

  const TABS = [
    { id: 't1', name: 'Board' },
    { id: 't2', name: 'Timeline' },
    { id: 't3', name: '  ' },
  ];

  it('opens a row to its tabs, one row at a time, and embeds the file at the tab pressed', async () => {
    tabsAnswer(TABS);
    const { onChoose } = open();
    await screen.findByText('Roadmap');
    const toggle = screen.getByRole('button', { name: 'Choose a tab of Roadmap' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    // A tab with no name still has one to choose it by.
    expect(await screen.findByRole('button', { name: 'Untitled tab' })).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Timeline' }));
    await waitFor(() =>
      expect(onChoose).toHaveBeenCalledWith({
        liveItem: { app: 'liveplanner', itemId: 'p1' },
        liveName: 'Roadmap',
        liveTab: { id: 't2', name: 'Timeline' },
      }),
    );
  });

  it('brings an opened row’s tabs into view, as it opens and once they are in', async () => {
    tabsAnswer(TABS);
    const scrolled: ScrollIntoViewOptions[] = [];
    const was = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (o?: boolean | ScrollIntoViewOptions) {
      if (this instanceof HTMLElement && this.hasAttribute('data-live-embed-tabs'))
        scrolled.push(o as ScrollIntoViewOptions);
    };
    try {
      open();
      await screen.findByText('Roadmap');
      fireEvent.click(screen.getByRole('button', { name: 'Choose a tab of Roadmap' }));
      await screen.findByRole('button', { name: 'Timeline' });
      expect(scrolled.length).toBeGreaterThanOrEqual(2);
      expect(scrolled.every((o) => o.block === 'nearest')).toBe(true);
    } finally {
      Element.prototype.scrollIntoView = was;
    }
  });

  it('makes the choice Fixed when readers may not switch tabs', async () => {
    tabsAnswer(TABS);
    const { onChoose } = open();
    await screen.findByText('Roadmap');
    fireEvent.click(screen.getByRole('button', { name: 'Choose a tab of Roadmap' }));
    fireEvent.click(await screen.findByRole('switch', { name: 'Readers can switch tabs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Board' }));
    await waitFor(() =>
      expect(onChoose).toHaveBeenCalledWith(
        expect.objectContaining({ liveTab: { id: 't1', name: 'Board' }, liveTabFixed: true }),
      ),
    );
  });

  it('offers the whole file alone for one tab, and Try Again when the tabs cannot be read', async () => {
    tabsAnswer([{ id: 't1', name: 'Board' }]);
    const { onChoose } = open();
    await screen.findByText('Roadmap');
    fireEvent.click(screen.getByRole('button', { name: 'Choose a tab of Roadmap' }));
    expect(await screen.findByText('This file has one tab')).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Whole file/ }));
    await waitFor(() =>
      expect(onChoose).toHaveBeenCalledWith({
        liveItem: { app: 'liveplanner', itemId: 'p1' },
        liveName: 'Roadmap',
      }),
    );
  });

  it('says a knowledgebase’s are pages, and offers Try Again when they cannot be read', async () => {
    tabsAnswer('fail');
    open();
    fireEvent.change(screen.getByLabelText('Find a file'), { target: { value: 'arch' } });
    await screen.findByText('Architecture handbook');
    fireEvent.click(screen.getByRole('button', { name: 'Choose a page of Architecture handbook' }));
    expect(await screen.findByText('Its pages could not be read.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Try Again/ })).toBeTruthy();
  });

  it('closes an open row on Escape, focus back on its chevron, and leaves the dialog open', async () => {
    tabsAnswer(TABS);
    const { onClose } = open();
    await screen.findByText('Roadmap');
    const toggle = screen.getByRole('button', { name: 'Choose a tab of Roadmap' });
    fireEvent.click(toggle);
    const board = await screen.findByRole('button', { name: 'Board' });
    fireEvent.keyDown(board, { key: 'Escape' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(toggle);
    await screen.findByRole('button', { name: 'Board' });
    fireEvent.keyDown(toggle, { key: 'Escape' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(onClose).not.toHaveBeenCalled();
  });
});
