// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppPageHeader } from './AppPageHeader';

// The bar's row (liveworkspace/docs/specs/004-index/one-explorer.md "The page's width"): the Explorer fills the window,
// so its header runs edge to edge with the logo over the sidebar (Work Tracker 1568); the Community keeps the site's
// centred 80rem column.

vi.mock('@/components/AccountControl', () => ({ AccountControl: () => null }));
vi.mock('@/components/explorer/AppAccountControl', () => ({ AppAccountControl: () => null }));

afterEach(cleanup);

const row = (container: HTMLElement) =>
  container.querySelector('header > div')!.className.split(' ');

describe('AppPageHeader', () => {
  it('runs edge to edge when wide (the Explorer)', () => {
    const { container } = render(<AppPageHeader app={null} marker="explorer" wide />);
    expect(row(container)).toContain('w-full');
    expect(row(container)).not.toContain('max-w-7xl');
    expect(row(container)).not.toContain('mx-auto');
  });

  it('keeps the site’s centred column otherwise (the Community)', () => {
    const { container } = render(<AppPageHeader app={null} marker="community" />);
    expect(row(container)).toEqual(expect.arrayContaining(['mx-auto', 'max-w-7xl']));
  });
});
