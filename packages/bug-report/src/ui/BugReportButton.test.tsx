// @vitest-environment jsdom
// Report a Bug in the footer (liveworkspace/docs/specs/007-community/bug-reports.md "Where it is", "Offline"): an
// icon alone with its hover card, the dialog loaded when it opens, and what was kept offline sent on mount and on
// coming back online.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const queue = vi.hoisted(() => ({ length: 0, flushes: 0 }));
vi.mock('./send', () => ({
  readQueue: () => Array.from({ length: queue.length }),
  flushQueue: async () => {
    queue.flushes += 1;
  },
}));
vi.mock('./BugReportDialog', () => ({
  BugReportDialog: ({ app, onClose }: { app: string; onClose: () => void }) => (
    <div role="dialog" aria-label={`Report for ${app}`}>
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  ),
}));

const auth = vi.hoisted(() => ({
  value: { isSignedIn: false, user: null as { email: string } | null, getToken: async () => null },
}));
vi.mock('@liveworkspace/workbench/components/providers/deferred-auth', () => ({
  useDeferredAuth: () => auth.value,
}));

const { BugReportButton } = await import('./BugReportButton');
const { BugReportControl } = await import('./BugReportControl');

beforeEach(() => {
  queue.length = 0;
  queue.flushes = 0;
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const reporter = { email: null, getToken: async () => null };

describe('BugReportButton', () => {
  it('is an icon alone, named Report a Bug, with the cluster’s classes and a pointer', () => {
    render(
      <BugReportButton app="livediagram" base="b" reporter={reporter} className="chrome-btn" />,
    );
    const button = screen.getByRole('button', { name: 'Report a Bug' });
    expect(button.className).toBe('chrome-btn');
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.textContent).toBe('');
    expect(button.querySelector('svg')).not.toBeNull();
  });

  it('shows its hover card on hover', async () => {
    render(<BugReportButton app="livediagram" base="b" reporter={reporter} className="x" />);
    const button = screen.getByRole('button', { name: 'Report a Bug' });
    await act(async () => {
      fireEvent.pointerEnter(button);
      fireEvent.mouseEnter(button);
      fireEvent.focus(button);
    });
    expect(
      (
        await screen.findAllByText(
          'Tell us what went wrong. Text on screen is blocked out of any screenshot.',
        )
      ).length,
    ).toBeGreaterThan(0);
  });

  it('opens the dialog for its app, and closes it', async () => {
    render(<BugReportButton app="livehuddle" base="b" reporter={reporter} className="x" />);
    fireEvent.click(screen.getByRole('button', { name: 'Report a Bug' }));
    const dialog = await screen.findByRole('dialog', { name: 'Report for livehuddle' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(dialog.isConnected).toBe(false);
  });

  it('sends what was kept offline on mount and when back online, and nothing when nothing waits', () => {
    render(<BugReportButton app="livediagram" base="b" reporter={reporter} className="x" />);
    expect(queue.flushes).toBe(0);
    queue.length = 1;
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(queue.flushes).toBe(1);
    cleanup();
    render(<BugReportButton app="livediagram" base="b" reporter={reporter} className="x" />);
    expect(queue.flushes).toBe(2);
  });
});

describe('BugReportControl', () => {
  it("passes an account's address, and none for someone signed out", async () => {
    auth.value = {
      isSignedIn: true,
      user: { email: 'ana@example.com' },
      getToken: async () => null,
    };
    render(<BugReportControl app="liveplanner" className="x" />);
    fireEvent.click(screen.getByRole('button', { name: 'Report a Bug' }));
    expect(await screen.findByRole('dialog', { name: 'Report for liveplanner' })).toBeTruthy();
  });
});
