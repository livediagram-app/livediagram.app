// @vitest-environment jsdom
// The Report a Bug dialog (liveworkspace/docs/specs/007-community/bug-reports.md "The dialog", "Sending", "Offline"):
// Title required, an account's address read only and a guest's optional, the screenshot taken, shown and removed,
// what is sent, and what each answer says.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BugReportInput } from '../index';
import type { SendOutcome } from './send';

const sent = vi.hoisted(() => ({
  calls: [] as { base: string; input: BugReportInput; token: string | null }[],
  outcome: 'sent' as SendOutcome,
}));
vi.mock('./send', () => ({
  sendBugReport: async (base: string, input: BugReportInput, token: string | null) => {
    sent.calls.push({ base, input, token });
    return sent.outcome;
  },
}));

const shots = vi.hoisted(() => ({ targets: [] as unknown[], result: null as unknown }));
vi.mock('./capture', async (original) => ({
  ...(await original<typeof import('./capture')>()),
  captureRedacted: async (target: unknown) => {
    shots.targets.push(target);
    return shots.result;
  },
}));

const { BugReportDialog } = await import('./BugReportDialog');

const BASE = 'https://www.liveworkspace.app/api/community';
const CAPTURE = {
  screenshot: { type: 'image/webp', data: 'AAAA' },
  url: 'blob:shot',
  width: 640,
  height: 360,
};

beforeEach(() => {
  sent.calls = [];
  sent.outcome = 'sent';
  shots.targets = [];
  shots.result = CAPTURE;
  URL.revokeObjectURL = vi.fn();
  window.history.replaceState(null, '', '/live/d/abc?share=secret#k');
  document.elementsFromPoint = () => [];
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function open(email: string | null = null, onClose = vi.fn()) {
  const getToken = vi.fn(async () => 'tok');
  render(
    <BugReportDialog
      app="livediagram"
      base={BASE}
      reporter={{ email, getToken }}
      appVersion="b123"
      onClose={onClose}
    />,
  );
  return { getToken, onClose };
}

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name, { exact: false });
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const send = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Send Report' }));
  });
};

describe('BugReportDialog', () => {
  it('opens with its illustrated header and Title first', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Report a Bug' })).toBeTruthy();
    expect(screen.getByText("Tell us what went wrong, and we'll look into it.")).toBeTruthy();
    expect(document.activeElement).toBe(field('Title'));
  });

  it('needs a title before it sends', async () => {
    open();
    await send();
    expect(screen.getByText('Give the bug a title.')).toBeTruthy();
    expect(sent.calls).toEqual([]);
  });

  it("sends a guest's report with their address, the page without its query, and no token", async () => {
    const { getToken } = open(null);
    type('Title', '  Arrows vanish ');
    type('What Happened', 'They go when I zoom.');
    type('Email', 'Ana@Example.com');
    await send();
    expect(getToken).not.toHaveBeenCalled();
    expect(sent.calls).toEqual([
      {
        base: BASE,
        token: null,
        input: {
          app: 'livediagram',
          title: 'Arrows vanish',
          description: 'They go when I zoom.',
          email: 'ana@example.com',
          pageUrl: 'http://localhost:3000/live/d/abc',
          browser: expect.any(String),
          appVersion: 'b123',
        },
      },
    ]);
    expect(screen.getByText('Thanks. Your report is in.')).toBeTruthy();
    expect(screen.getByText("We'll email ana@example.com when it's fixed.")).toBeTruthy();
  });

  it("refuses a guest's address that isn't one, and sends without one left empty", async () => {
    open(null);
    type('Title', 'Broke');
    type('Email', 'ana');
    await send();
    expect(screen.getByText("That doesn't look like an email address.")).toBeTruthy();
    expect(sent.calls).toEqual([]);
    type('Email', '');
    await send();
    expect(sent.calls[0]!.input.email).toBeUndefined();
    expect(screen.getByText('Thanks for helping make it better.')).toBeTruthy();
  });

  it("shows an account's address read only, and sends its token instead of an address", async () => {
    open('ana@example.com');
    const email = field('Email');
    expect(email.value).toBe('ana@example.com');
    expect(email.readOnly).toBe(true);
    expect(screen.getByText("We'll email you here when it's fixed.")).toBeTruthy();
    type('Title', 'Broke');
    await send();
    expect(sent.calls[0]!.token).toBe('tok');
    expect(sent.calls[0]!.input.email).toBeUndefined();
  });

  it('takes the whole screen, shows the very image it will send, and removes it', async () => {
    open();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Whole Screen' }));
    });
    await waitFor(() => expect(screen.getByRole('img')).toBeTruthy());
    expect(shots.targets).toEqual(['screen']);
    const img = screen.getByRole<HTMLImageElement>('img');
    expect(img.src).toBe('blob:shot');
    expect(img.alt).toBe('The screenshot that will be sent, its text blocked out');
    expect(screen.getByText('640 × 360, text blocked out')).toBeTruthy();
    type('Title', 'Broke');
    await send();
    expect(sent.calls[0]!.input.screenshot).toEqual(CAPTURE.screenshot);
  });

  it('removes the screenshot before sending, and lets go of its preview', async () => {
    open();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Whole Screen' }));
    });
    await waitFor(() => screen.getByRole('button', { name: 'Remove' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.queryByRole('img')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:shot');
    type('Title', 'Broke');
    await send();
    expect(sent.calls[0]!.input.screenshot).toBeUndefined();
  });

  it('steps aside for Pick an Element, then comes back with what was typed and the picked screenshot', async () => {
    open();
    type('Title', 'Kept');
    fireEvent.click(screen.getByRole('button', { name: 'Pick an Element' }));
    expect(screen.getByRole('toolbar', { name: 'Pick an Element' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Report a Bug' })).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Whole Screen' }));
    });
    await waitFor(() => expect(screen.getByRole('img')).toBeTruthy());
    expect(field('Title').value).toBe('Kept');
  });

  it('comes back unchanged when the picker is cancelled', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Pick an Element' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('heading', { name: 'Report a Bug' })).toBeTruthy();
    expect(shots.targets).toEqual([]);
  });

  it("says so when the screenshot couldn't be taken, and still sends", async () => {
    shots.result = null;
    open();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Whole Screen' }));
    });
    await waitFor(() =>
      expect(
        screen.getByText(
          "That part of the page couldn't be captured. You can still send the report without it.",
        ),
      ).toBeTruthy(),
    );
  });

  it.each([
    [
      'rate_limited',
      "You've sent a few reports in a short while. Please wait a minute and try again.",
    ],
    ['unavailable', "Bug reports aren't available right now. Please try again later."],
    ['not_saved', "We couldn't send your report. Please try again."],
    ['invalid', "We couldn't send your report. Please try again."],
    [
      'unsaved',
      "You're offline, and this report couldn't be saved. Please try again when you're back online.",
    ],
  ] as const)('says what %s means, and keeps the report to try again', async (outcome, words) => {
    sent.outcome = outcome;
    open();
    type('Title', 'Broke');
    await send();
    expect(screen.getByRole('alert').textContent).toBe(words);
    expect(field('Title').value).toBe('Broke');
  });

  it('says a report kept offline sends itself later', async () => {
    sent.outcome = 'queued';
    const { onClose } = open();
    type('Title', 'Broke');
    await send();
    expect(screen.getByText("You're offline.")).toBeTruthy();
    expect(
      screen.getByText(
        "Your report is saved in this browser and sends itself when you're back online.",
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('closes from Cancel', () => {
    const { onClose } = open();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });
});
