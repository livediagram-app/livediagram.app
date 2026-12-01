// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EmbedChrome } from './EmbedChrome';

const ONE = [{ id: 't1', name: 'Overview' }];
const TWO = [...ONE, { id: 't2', name: 'Details' }];

afterEach(cleanup);

// The embed's chrome (docs/specs/013-workspace/embeds.md "What renders"): a share-code embed links out, a live
// embed's frame (no share code) does not, as the host's own row holds Open (Work Tracker 1386).
describe('EmbedChrome', () => {
  it('links a share-code embed out to its share view', () => {
    render(<EmbedChrome tabs={ONE} activeId="t1" onSelectTab={() => {}} shareCode="CODE2345" />);
    const link = screen.getByRole('link', { name: 'Open in livedocuments' });
    expect(link.getAttribute('href')).toBe('/document/shared?s=CODE2345');
  });

  it("draws no badge in a live embed's frame, and the tab switcher only for several tabs", () => {
    const { rerender } = render(
      <EmbedChrome tabs={ONE} activeId="t1" onSelectTab={() => {}} shareCode={null} />,
    );
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<EmbedChrome tabs={TWO} activeId="t2" onSelectTab={() => {}} shareCode={null} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('button').textContent).toContain('Details');
  });

  it('switches tabs from the switcher menu', () => {
    const onSelectTab = vi.fn();
    render(<EmbedChrome tabs={TWO} activeId="t2" onSelectTab={onSelectTab} shareCode={null} />);
    fireEvent.click(screen.getByRole('button', { name: /Details/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Overview/ }));
    expect(onSelectTab).toHaveBeenCalledWith('t1');
  });

  // A live embed kept on one tab (liveworkspace/docs/specs/004-index/live-embeds.md "A fixed tab"): no switcher.
  it("draws no tab switcher in a live embed's frame kept on one tab", () => {
    window.history.replaceState(null, '', '/embed/workbench?d=x&live=1&tabs=fixed');
    try {
      render(<EmbedChrome tabs={TWO} activeId="t2" onSelectTab={() => {}} shareCode={null} />);
      expect(screen.queryByRole('button')).toBeNull();
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});
