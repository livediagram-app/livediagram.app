// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { EmbedChrome } from './EmbedChrome';

const ONE = [{ id: 't1', name: 'Overview' }];
const TWO = [...ONE, { id: 't2', name: 'Details' }];

afterEach(cleanup);

// liveknowledge's binding of the shared embed chrome (docs/specs/013-workspace/embeds.md "What renders"); the chrome itself,
// its tab menu and its fit are tested in @liveworkspace/workbench (components/chrome/EmbedChrome.test.tsx).
describe('EmbedChrome', () => {
  it('links a share-code embed out to its share view', () => {
    render(<EmbedChrome tabs={ONE} activeId="t1" onSelectTab={() => {}} shareCode="CODE2345" />);
    const link = screen.getByRole('link', { name: 'Open in liveknowledge' });
    expect(link.getAttribute('href')).toBe('/document/shared?s=CODE2345');
  });

  it('draws no badge without a share code, and names its tab menu', async () => {
    render(<EmbedChrome tabs={TWO} activeId="t2" onSelectTab={() => {}} shareCode={null} />);
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Details/ }));
    expect((await screen.findByRole('menu')).getAttribute('aria-label')).toBe('Pages');
  });
});
