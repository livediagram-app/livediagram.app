// @vitest-environment jsdom
// Send to Plan's picker (liveworkspace/docs/specs/004-index/send-to-plan.md "The picker"): a plan, its board and
// column, the card read from the words and editable, Send; one card each or a checklist; an already sent place
// offered first; New Plan; a plan the person cannot edit locked; refusals said plainly. The clock is pinned.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IndexError, type PlanSend, type PlanSendPlace } from '@liveworkspace/index-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { comeBackToPage, leaveReturnClock } from '@liveworkspace/explorer/return-to-tab-testing';

const toast = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn(), warning: vi.fn() }));
vi.mock('../../hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('../../lib/index-client', () => ({ indexClient: {} }));

import { SendToPlanDialog } from './SendToPlanDialog';
import { addSends, setSendSource } from './send-store';
import { sendPlace } from './send-to-plan-entry';
import { SEND_MEMORY_KEY } from './send-memory';

const TODAY = new Date(2026, 10, 18);
const place = (text: string, elementId = 'e1'): PlanSendPlace =>
  sendPlace({ app: 'livediagram', itemId: 'D', kind: 'element', tabId: 't1', elementId, text });
const plan = (id: string, title: string, access: 'edit' | 'view' = 'edit') =>
  ({ id, title, access, app: 'liveplanner' }) as never;
const made = (over: Partial<PlanSend> = {}): PlanSend => ({
  id: 'ps_1',
  ref: 'element:t1:e1:',
  kind: 'element',
  plan: { id: 'P', title: 'Sprint' },
  card: { id: 'c1', title: 'Fix login', column: 'To Do', done: false },
  link: 'https://lp/project/P#item=c1',
  at: 1,
  ...over,
});

function client(over: Record<string, unknown> = {}) {
  return {
    listItems: vi
      .fn()
      .mockResolvedValue({ items: [plan('P', 'Sprint'), plan('V', 'Viewed', 'view')] }),
    automationTarget: vi.fn().mockResolvedValue({
      app: 'liveplanner',
      title: 'Sprint',
      boards: [
        { id: 'b1', name: 'Board', columns: ['To Do', 'Doing'] },
        { id: 'b2', name: 'Later', columns: ['Someday'] },
      ],
      people: [{ name: 'Ben Ito' }],
    }),
    sendToPlan: vi.fn().mockResolvedValue({ sends: [made()] }),
    newPlanForSend: vi.fn().mockResolvedValue({ item: plan('N', 'Plans from Retro') }),
    linkedTabs: vi.fn().mockResolvedValue({ source: 'can', target: 'can' }),
    linkTabs: vi.fn().mockResolvedValue({ source: 'made', target: 'made' }),
    ...over,
  };
}

const open = (
  c: ReturnType<typeof client>,
  places = [place('Fix login @ben by Friday')],
  onClose = vi.fn(),
) =>
  render(
    <SendToPlanDialog
      request={{ places, noun: places.length > 1 ? 'stickies' : 'sticky' }}
      sourceId="D"
      sourceTitle="Retro"
      onClose={onClose}
      client={c as never}
      today={TODAY}
    />,
  );

afterEach(() => {
  cleanup();
  setSendSource(null);
  localStorage.clear();
  vi.clearAllMocks();
});

describe('SendToPlanDialog', () => {
  it('sends one card read from the words, to the board and column picked, and remembers where', async () => {
    const c = client();
    const onClose = vi.fn();
    open(c, undefined, onClose);
    expect(screen.getByText(/from this sticky/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Send to Plan/ }).hasAttribute('disabled')).toBe(
      true,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLSelectElement>('Assignee').value).toBe('Ben Ito'),
    );
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Fix login');
    expect(screen.getByLabelText<HTMLInputElement>('Due').value).toBe('2026-11-20');
    expect(document.activeElement).toBe(screen.getByLabelText('Title'));
    fireEvent.change(screen.getByLabelText('Board'), { target: { value: 'b2' } });
    expect(screen.getByLabelText<HTMLSelectElement>('Column').value).toBe('Someday');
    fireEvent.change(screen.getByLabelText('Board'), { target: { value: 'b1' } });
    fireEvent.change(screen.getByLabelText('Column'), { target: { value: 'Doing' } });
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Fix the login' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send to Plan' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(c.sendToPlan).toHaveBeenCalledWith('P', {
      board: 'b1',
      column: 'Doing',
      cards: [
        expect.objectContaining({ title: 'Fix the login', assignee: 'Ben Ito', due: '2026-11-20' }),
      ],
    });
    expect(toast.success).toHaveBeenCalledWith('Sent a card to Sprint', expect.anything());
    const opened = vi.spyOn(window, 'open').mockImplementation(() => null);
    (toast.success.mock.calls[0]![1] as { action: { onSelect: () => void } }).action.onSelect();
    expect(opened).toHaveBeenCalled();
    expect(localStorage.getItem(SEND_MEMORY_KEY)).toContain('"planId":"P"');
  });

  it('opens on the plan last sent to, and says when nobody in it has the name mentioned', async () => {
    localStorage.setItem(
      SEND_MEMORY_KEY,
      JSON.stringify({
        D: { planId: 'P', planTitle: 'Sprint', board: 'b2', column: 'Someday', at: 1 },
      }),
    );
    const c = client({
      automationTarget: vi.fn().mockResolvedValue({
        app: 'liveplanner',
        title: 'S',
        boards: [{ id: 'b2', name: 'L', columns: ['Someday'] }],
      }),
    });
    open(c, [place('Ship it @zed')]);
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLSelectElement>('Column').value).toBe('Someday'),
    );
    expect(screen.getByText('Nobody in this plan is called zed.')).toBeTruthy();
    expect(c.automationTarget).toHaveBeenCalledWith('P', expect.anything());
  });

  it('makes one card each, or one with a checklist, from several places', async () => {
    const c = client({
      sendToPlan: vi.fn().mockResolvedValue({
        sends: [
          made(),
          made({ id: 'ps_2', card: { id: 'c2', title: 'B', column: 'To Do', done: false } }),
        ],
      }),
    });
    open(c, [place('One', 'a'), place('Two', 'b')]);
    expect(screen.getByText(/from these stickies/)).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    await screen.findByRole('button', { name: '2 Cards' });
    expect(screen.queryByLabelText('Title')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'One Card with a Checklist' }));
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Retro actions');
    fireEvent.click(screen.getByRole('button', { name: '2 Cards' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Send to Plan' }).hasAttribute('disabled')).toBe(
        false,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send to Plan' }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Sent 2 cards to Sprint', expect.anything()),
    );
    expect((c.sendToPlan.mock.calls[0]![1] as { cards: unknown[] }).cards).toHaveLength(2);
  });

  it("makes an answer's items one card each, every title editable, with no Connect as tabs", async () => {
    const c = client({ sendToPlan: vi.fn().mockResolvedValue({ sends: [made()] }) });
    const items = ['Book the venue', 'Send the invites\n- by email'].map((text) =>
      sendPlace({ app: 'livediagram', itemId: 'D', kind: 'text', tabId: null, text }),
    );
    render(
      <SendToPlanDialog
        request={{ places: items, noun: 'answer' }}
        sourceId="D"
        sourceTitle="Retro"
        onClose={vi.fn()}
        client={c as never}
        today={TODAY}
      />,
    );
    expect(screen.getByText(/from this answer/)).toBeTruthy();
    // Its rows sit at the top, so a phone's tall sheet leaves no gap between the plans and the card.
    expect(document.querySelector('[data-send-body]')!.className).toContain('content-start');
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    const second = await screen.findByLabelText<HTMLInputElement>('Card 2 title');
    expect(screen.getByLabelText<HTMLInputElement>('Card 1 title').value).toBe('Book the venue');
    expect(second.value).toBe('Send the invites');
    fireEvent.change(second, { target: { value: 'Send the invites by email' } });
    // Blank, a title falls back to its words' own.
    fireEvent.change(screen.getByLabelText('Card 1 title'), { target: { value: '  ' } });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Send to Plan' }).hasAttribute('disabled')).toBe(
        false,
      ),
    );
    expect(screen.queryByRole('switch', { name: 'Connect as tabs' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Send to Plan' }));
    await waitFor(() => expect(c.sendToPlan).toHaveBeenCalled());
    const { cards } = c.sendToPlan.mock.calls[0]![1] as {
      cards: { title: string; places: PlanSendPlace[] }[];
    };
    expect(cards.map((card) => card.title)).toEqual([
      'Book the venue',
      'Send the invites by email',
    ]);
    expect(cards[1]!.places[0]).toMatchObject({ kind: 'text', tabId: null, elementId: null });
    expect(c.linkTabs).not.toHaveBeenCalled();
  });

  it('offers the card a place was already sent to, and sends again only when asked', async () => {
    setSendSource('D', null, { planSends: vi.fn().mockResolvedValue({ sends: [] }) });
    act(() => addSends([made()]));
    const c = client();
    // The banner is brought into view, and the Title takes no focus, so a phone's keyboard leaves it showing.
    const scrolled = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrolled,
    });
    open(c, [place('Fix login')]);
    expect(screen.getByText(/Already sent:/)).toBeTruthy();
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    const opened = vi.spyOn(window, 'open').mockImplementation(() => null);
    fireEvent.click(screen.getByRole('button', { name: 'Open Card' }));
    expect(opened).toHaveBeenCalledWith(
      'https://lp/project/P#item=c1',
      '_blank',
      'noopener,noreferrer',
    );
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    const again = await screen.findByRole('button', { name: 'Send Again' });
    expect(document.activeElement).not.toBe(screen.getByLabelText('Title'));
    await waitFor(() => expect(again.hasAttribute('disabled')).toBe(false));
    fireEvent.click(again);
    await waitFor(() =>
      expect(c.sendToPlan).toHaveBeenCalledWith('P', expect.objectContaining({ again: true })),
    );
  });

  it('shows the card the index says was already sent, when the list had not caught up', async () => {
    const c = client({
      sendToPlan: vi
        .fn()
        .mockRejectedValue(new IndexError(409, 'already_sent', null, null, null, { send: made() })),
    });
    open(c, [place('Fix login')]);
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    const send = await screen.findByRole('button', { name: 'Send to Plan' });
    await waitFor(() => expect(send.hasAttribute('disabled')).toBe(false));
    fireEvent.click(send);
    expect(await screen.findByText(/Already sent:/)).toBeTruthy();
  });

  it.each([
    [new IndexError(429, 'rate_limited'), /a lot of cards/],
    [new IndexError(409, 'source_full'), /as many cards as it may/],
    [
      new IndexError(422, 'plan_refused', null, null, null, { reason: 'the board is full' }),
      /The plan refused: the board is full\./,
    ],
    [new IndexError(422, 'plan_refused'), /The plan refused the card\./],
    [new IndexError(403, 'forbidden'), /can't add cards to this plan/],
    [new IndexError(409, 'already_sent'), null],
    [new Error('offline'), /Check your connection/],
  ])('says why a send was refused (%s)', async (err, words) => {
    const c = client({ sendToPlan: vi.fn().mockRejectedValue(err) });
    open(c, [place('Fix login')]);
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    const send = await screen.findByRole('button', { name: 'Send to Plan' });
    await waitFor(() => expect(send.hasAttribute('disabled')).toBe(false));
    fireEvent.click(send);
    if (words) expect((await screen.findByRole('alert')).textContent).toMatch(words);
    else await waitFor(() => expect(send.hasAttribute('disabled')).toBe(false));
  });

  it('makes a New Plan and picks it; says when that fails', async () => {
    const c = client();
    open(c);
    // Enter in the dialog's form with no plan picked yet sends nothing.
    fireEvent.submit((await screen.findByRole('button', { name: 'New Plan' })).closest('form')!);
    expect(c.sendToPlan).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'New Plan' }));
    const name = screen.getByLabelText<HTMLInputElement>("New plan's name");
    expect(name.value).toBe('Plans from Retro');
    // An input method composing a word keeps its Enter and Escape: the row stays, no plan made.
    fireEvent.keyDown(name, { key: 'Escape', isComposing: true });
    fireEvent.keyDown(name, { key: 'Enter', keyCode: 229 });
    expect(screen.getByLabelText("New plan's name")).toBe(name);
    expect(c.newPlanForSend).not.toHaveBeenCalled();
    fireEvent.keyDown(name, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'New Plan' }));
    // Not a form inside the dialog's form: a nested form submits the page in a browser.
    expect(
      screen.getByRole('group', { name: 'New Plan' }).closest('form')?.querySelector('form'),
    ).toBeNull();
    fireEvent.keyDown(screen.getByLabelText("New plan's name"), { key: 'a' });
    fireEvent.keyDown(screen.getByLabelText("New plan's name"), { key: 'Enter' });
    await waitFor(() => expect(c.newPlanForSend).toHaveBeenCalledWith('Plans from Retro'));
    // Making a plan never sends the card: the name's row is not a form inside the dialog's form.
    expect(c.sendToPlan).not.toHaveBeenCalled();
    // The name's row closes once asked, so a second press never makes a second plan.
    expect(screen.queryByLabelText("New plan's name")).toBeNull();
    expect(c.newPlanForSend).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole('button', { name: /Plans from Retro/, pressed: true }),
    ).toBeTruthy();
    cleanup();
    const failing = client({ newPlanForSend: vi.fn().mockRejectedValue(new Error('x')) });
    open(failing);
    fireEvent.click(await screen.findByRole('button', { name: 'New Plan' }));
    fireEvent.change(screen.getByLabelText("New plan's name"), { target: { value: '  ' } });
    fireEvent.keyDown(screen.getByLabelText("New plan's name"), { key: 'Enter' });
    expect(failing.newPlanForSend).not.toHaveBeenCalled();
    expect(failing.sendToPlan).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("New plan's name"), { target: { value: 'Q4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Make' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Couldn't make the plan/);
  });

  it('locks a plan the person can only view, and says when a plan refuses or has no board', async () => {
    const c = client({ automationTarget: vi.fn().mockRejectedValue(new Error('403')) });
    open(c);
    const viewed = await screen.findByRole('button', { name: /Viewed/ });
    expect(viewed.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(viewed);
    expect(c.automationTarget).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Sprint/ }));
    expect(await screen.findByText(/You can't add cards to this plan/)).toBeTruthy();
    cleanup();
    open(
      client({ automationTarget: vi.fn().mockResolvedValue({ app: 'liveplanner', title: 'S' }) }),
    );
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    expect(await screen.findByText(/no board yet/)).toBeTruthy();
    cleanup();
    // A locked plan keeps its name on the row, Untitled plan when it has none, with the reason under it.
    open(client({ listItems: vi.fn().mockResolvedValue({ items: [plan('U', '', 'view')] }) }));
    const untitled = await screen.findByRole('button', { name: /Untitled plan/ });
    expect(untitled.getAttribute('aria-disabled')).toBe('true');
    expect(document.getElementById('locked-U')?.textContent).toBe("You can't add cards");
    expect(untitled.getAttribute('aria-describedby')).toBe('locked-U');
  });

  it('searches the plans, says when none match or none load, and moves along them by keys', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const c = client();
    c.listItems
      .mockResolvedValueOnce({ items: [plan('P', 'Sprint'), plan('Q', 'Quarter')] })
      .mockResolvedValueOnce({ items: [] });
    open(c);
    const first = await screen.findByRole('button', { name: /Sprint/ });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toContain('Quarter');
    fireEvent.keyDown(first, { key: 'ArrowUp' });
    fireEvent.keyDown(first, { key: 'Tab' });
    fireEvent.change(screen.getByLabelText('Search your plans'), {
      target: { value: 'zzz' },
    });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect((await screen.findAllByText(/zzz/)).length).toBeGreaterThan(0);
    expect(c.listItems).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'zzz' }),
      expect.anything(),
    );
    vi.useRealTimers();
    cleanup();
    open(client({ listItems: vi.fn().mockRejectedValue(new Error('x')) }));
    expect(await screen.findByText("Couldn't load your plans")).toBeTruthy();
    cleanup();
    open(client({ listItems: vi.fn().mockResolvedValue({ items: [] }) }));
    expect(await screen.findByText('No plans yet')).toBeTruthy();
    cleanup();
    // The plan last sent to stays listed, picked, when Recent has not got it (made with New Plan, never opened).
    localStorage.setItem(
      SEND_MEMORY_KEY,
      JSON.stringify({
        D: { planId: 'P', planTitle: 'Sprint', board: 'b1', column: 'To Do', at: 1 },
      }),
    );
    open(client({ listItems: vi.fn().mockResolvedValue({ items: [] }) }));
    const held = await screen.findByRole('button', { name: 'Sprint' });
    expect(held.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText('No plans yet')).toBeNull();
    cleanup();
    // A held plan with no title reads as Untitled plan.
    localStorage.setItem(
      SEND_MEMORY_KEY,
      JSON.stringify({ D: { planId: 'P', planTitle: '', board: 'b1', column: 'To Do', at: 1 } }),
    );
    open(client({ listItems: vi.fn().mockResolvedValue({ items: [] }) }));
    expect(
      (await screen.findByRole('button', { name: 'Untitled plan' })).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('closes from its close button and Cancel', () => {
    const onClose = vi.fn();
    open(client(), undefined, onClose);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

// A read still running when the picker closes is dropped, never said as a failure.
const hangs = (_: unknown, opts?: { signal?: AbortSignal }) =>
  new Promise((_resolve, reject) => {
    opts?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });

describe('SendToPlanDialog, the edges', () => {
  it('drops the plans and the plan read when it closes before they land', async () => {
    const listing = client({ listItems: vi.fn(hangs) });
    const { unmount } = open(listing);
    await act(async () => {});
    unmount();
    const target = client({ automationTarget: vi.fn((id: string, o?: object) => hangs(id, o)) });
    const second = open(target);
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    await act(async () => {});
    second.unmount();
    expect(target.automationTarget).toHaveBeenCalled();
  });

  it('names an untitled source and plan, and says how many a cut send makes', async () => {
    const c = client({
      listItems: vi.fn().mockResolvedValue({ items: [plan('P', '')] }),
      sendToPlan: vi.fn().mockResolvedValue({ sends: [] }),
    });
    const places = [place('One', 'e1'), place('Two', 'e2')];
    render(
      <SendToPlanDialog
        request={{ places, noun: 'stickies', cut: 30 }}
        sourceId="D"
        sourceTitle=""
        onClose={vi.fn()}
        client={c as never}
        today={TODAY}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Untitled plan/ }));
    expect((await screen.findByText(/a send makes at most/)).textContent).toBe(
      'The first 2 of 30: a send makes at most 2 cards.',
    );
    fireEvent.click(await screen.findByRole('button', { name: 'One Card with a Checklist' }));
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Untitled actions');
    const send = screen.getByRole('button', { name: 'Send to Plan' });
    await waitFor(() => expect(send.hasAttribute('disabled')).toBe(false));
    fireEvent.click(send);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Sent 0 cards to the plan', {}));
    fireEvent.click(screen.getByRole('button', { name: 'New Plan' }));
    expect(screen.getByLabelText<HTMLInputElement>("New plan's name").value).toBe(
      'Plans from Untitled',
    );
  });

  it('picks the assignee and the due day by hand, and a board with no columns', async () => {
    const c = client({
      automationTarget: vi.fn().mockResolvedValue({
        app: 'liveplanner',
        title: 'Sprint',
        boards: [
          { id: 'b1', name: 'Board', columns: ['To Do'] },
          { id: 'b2', name: 'Empty', columns: [] },
        ],
        people: [{ name: 'Ben Ito' }, { name: 'Ana Ruiz' }],
      }),
    });
    open(c, [place('Fix login')]);
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    const who = await screen.findByLabelText<HTMLSelectElement>('Assignee');
    await waitFor(() => expect(who.disabled).toBe(false));
    fireEvent.change(who, { target: { value: 'Ana Ruiz' } });
    expect(who.value).toBe('Ana Ruiz');
    const due = screen.getByLabelText<HTMLInputElement>('Due');
    fireEvent.change(due, { target: { value: '2026-12-01' } });
    expect(screen.getByLabelText<HTMLInputElement>('Due').value).toBe('2026-12-01');
    fireEvent.change(screen.getByLabelText<HTMLInputElement>('Due'), { target: { value: '' } });
    expect(screen.getByLabelText<HTMLInputElement>('Due').value).toBe('');
    fireEvent.change(screen.getByLabelText('Board'), { target: { value: 'b2' } });
    expect(screen.getByLabelText<HTMLSelectElement>('Column').value).toBe('');
  });

  it.each([
    [new IndexError(404, 'not_found'), /can't add cards to this plan/],
    [new IndexError(500, 'server_error'), /Check your connection/],
  ])('says why a send was refused, by status (%s)', async (err, words) => {
    open(client({ sendToPlan: vi.fn().mockRejectedValue(err) }), [place('Fix login')]);
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    const send = await screen.findByRole('button', { name: 'Send to Plan' });
    await waitFor(() => expect(send.hasAttribute('disabled')).toBe(false));
    fireEvent.click(send);
    expect((await screen.findByRole('alert')).textContent).toMatch(words);
  });

  it('clears a search that matched nothing, and keeps typing in the new plan’s name', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const c = client();
    c.listItems
      .mockResolvedValueOnce({ items: [plan('P', 'Sprint')] })
      .mockResolvedValueOnce({ items: [] })
      .mockResolvedValue({ items: [plan('P', 'Sprint')] });
    open(c);
    await screen.findByRole('button', { name: /Sprint/ });
    fireEvent.change(screen.getByLabelText('Search your plans'), { target: { value: 'zzz' } });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    // The no-matches state's own Clear (the search box has one too).
    await screen.findAllByText(/zzz/);
    const clears = screen.getAllByRole('button', { name: /Clear/ });
    fireEvent.click(clears.find((b) => b.textContent?.trim())!);
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByLabelText<HTMLInputElement>('Search your plans').value).toBe('');
    vi.useRealTimers();
    fireEvent.click(screen.getByRole('button', { name: 'New Plan' }));
    const name = screen.getByLabelText<HTMLInputElement>("New plan's name");
    fireEvent.keyDown(name, { key: 'a' });
    expect(screen.getByLabelText("New plan's name")).toBeTruthy();
  });
});

// Connect as tabs (connected-tabs.md "Linked from a Send to").
describe('connect as tabs', () => {
  const pickSprint = async () => {
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    return screen.findByRole('switch', { name: 'Connect as tabs' });
  };

  it('is on by default and links the source and the plan once the cards are made', async () => {
    const c = client();
    const onClose = vi.fn();
    open(c, undefined, onClose);
    const row = await pickSprint();
    await waitFor(() => expect(c.linkedTabs).toHaveBeenCalledWith('D', 'P', expect.anything()));
    expect(row.getAttribute('aria-checked')).toBe('true');
    expect(row.textContent).toContain('Retro and Sprint each get a tab that opens the other.');
    fireEvent.click(screen.getByRole('button', { name: 'Send to Plan' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    await waitFor(() => expect(c.linkTabs).toHaveBeenCalledWith('D', 'P'));
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('shows two files already connected, and adds nothing', async () => {
    const c = client({
      linkedTabs: vi.fn().mockResolvedValue({ source: 'connected', target: 'connected' }),
    });
    const onClose = vi.fn();
    open(c, undefined, onClose);
    fireEvent.click(await screen.findByRole('button', { name: /Sprint/ }));
    expect(await screen.findByText('Connected as tabs')).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Connect as tabs' })).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Send to Plan' }).disabled).toBe(
        false,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send to Plan' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(c.linkTabs).not.toHaveBeenCalled();
  });

  it('links nothing when switched off, or when the send fails', async () => {
    const c = client();
    const onClose = vi.fn();
    open(c, undefined, onClose);
    const row = await pickSprint();
    fireEvent.click(row);
    expect(row.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Send to Plan' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(c.linkTabs).not.toHaveBeenCalled();
    cleanup();
    setSendSource(null);
    localStorage.clear();
    const failing = client({ sendToPlan: vi.fn().mockRejectedValue(new Error('down')) });
    open(failing);
    await pickSprint();
    fireEvent.click(screen.getByRole('button', { name: 'Send to Plan' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(failing.linkTabs).not.toHaveBeenCalled();
  });

  it('says when only one file got its tab, and when linking failed after a send', async () => {
    const c = client({
      linkedTabs: vi.fn().mockResolvedValue({ source: 'cannot', target: 'can' }),
      linkTabs: vi.fn().mockResolvedValue({ source: 'cannot', target: 'made' }),
    });
    const onClose = vi.fn();
    open(c, undefined, onClose);
    const row = await pickSprint();
    await waitFor(() =>
      expect(row.textContent).toContain('Only Sprint gets a tab: you can’t change Retro’s tabs.'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send to Plan' }));
    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith(
        'Connected one way: only Sprint got a tab, as you can’t change Retro’s tabs.',
      ),
    );
    cleanup();
    setSendSource(null);
    localStorage.clear();
    const failing = client({ linkTabs: vi.fn().mockRejectedValue(new Error('down')) });
    open(failing, undefined, vi.fn());
    await pickSprint();
    fireEvent.click(screen.getByRole('button', { name: 'Send to Plan' }));
    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith(
        'Sent. The two files could not be connected as tabs just now.',
      ),
    );
  });
});

describe('SendToPlanDialog, back on the page (Work Tracker 1460)', () => {
  afterEach(leaveReturnClock);

  it('reads the plans again, showing a rename, and keeps them when that read fails', async () => {
    const c = client();
    c.listItems
      .mockResolvedValueOnce({ items: [plan('P', 'Sprint')] })
      .mockResolvedValueOnce({ items: [plan('P', 'Sprint 12')] })
      .mockRejectedValueOnce(new Error('offline'));
    open(c);
    await screen.findByRole('button', { name: /Sprint/ });
    act(() => comeBackToPage());
    expect(await screen.findByRole('button', { name: /Sprint 12/ })).toBeTruthy();
    act(() => comeBackToPage());
    await waitFor(() => expect(c.listItems).toHaveBeenCalledTimes(3));
    await act(async () => {});
    expect(screen.getByRole('button', { name: /Sprint 12/ })).toBeTruthy();
  });
});
