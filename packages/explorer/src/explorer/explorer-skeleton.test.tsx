// The Explorer's skeleton, while the host finds out who is here (liveworkspace/docs/specs/010-site/site.md "The
// Explorer"), and the small text links' tap areas.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExplorerSkeleton } from '../index';
import { CARD_GRID, EXPLORER_MAIN, EXPLORER_PANE, SECTION_LINK } from '../ui/classes';

describe('ExplorerSkeleton', () => {
  it('is busy, says so to a screen reader, and lays out as the Explorer’s own body does', () => {
    render(<ExplorerSkeleton />);
    const main = screen.getByRole('main');
    expect(main.getAttribute('aria-busy')).toBe('true');
    expect(main.className).toBe(EXPLORER_MAIN);
    expect(screen.getByRole('status').textContent).toBe('Loading the Explorer');
    // The shapes are decoration: nothing in them is read out.
    for (const part of main.querySelectorAll(':scope > div')) {
      expect(part.getAttribute('aria-hidden')).toBe('true');
    }
    expect(main.querySelectorAll('.h-36')).toHaveLength(6);
  });
});

// Work Tracker 1568: the page fills the window, the sidebar at its left edge, and the pane's grids follow the pane.
describe('the page’s width', () => {
  it('has no centred column or cap, so the sidebar stands at the window’s left edge', () => {
    const classes = EXPLORER_MAIN.split(' ');
    expect(classes).toContain('w-full');
    expect(classes.filter((c) => c.startsWith('max-w-') || c === 'mx-auto')).toEqual([]);
  });
  it('makes the pane the container its grids measure, from sm (the skeleton’s too)', () => {
    render(<ExplorerSkeleton />);
    const pane = screen.getByRole('main').querySelector(':scope > div:last-child')!;
    expect(pane.className).toBe(EXPLORER_PANE);
    expect(EXPLORER_PANE.split(' ')).toContain('sm:@container');
  });
  it('adds a card column at each step of the pane’s width, two on a phone', () => {
    expect(CARD_GRID.split(' ').filter((c) => /grid-cols-\d$/.test(c))).toEqual([
      'grid-cols-2',
      '@[40rem]:grid-cols-3',
      '@[64rem]:grid-cols-4',
      '@[84rem]:grid-cols-5',
      '@[104rem]:grid-cols-6',
    ]);
  });
});

describe('section links', () => {
  it('reach a finger’s 44px on a touch screen (See More, See All)', () => {
    expect(SECTION_LINK.split(' ')).toEqual(expect.arrayContaining(['relative', 'touch-target']));
  });
});
