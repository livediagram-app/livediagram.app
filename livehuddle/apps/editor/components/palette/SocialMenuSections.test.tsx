// @vitest-environment jsdom
// docs/specs/009-elements/social-pieces.md "Jukebox": the menu lists the six built-in tunes, the one playing ticked
// (the first when none is set), above the Music Link field.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, JUKEBOX_TUNES, type ShapeElement } from '@livehuddle/document';
import { JukeboxMenuSection } from './SocialMenuSections';

afterEach(cleanup);

const jukebox = (jukeboxSource?: string) =>
  ({ ...createShape('jukebox', 0, 0), id: 'jb', jukeboxSource }) as ShapeElement;

function menu(source?: string) {
  const onSetSource = vi.fn();
  render(
    <JukeboxMenuSection
      target={jukebox(source)}
      sectionProps={() => ({ open: true, onToggle: () => {} })}
      onSetSource={onSetSource}
    />,
  );
  return onSetSource;
}

const ticked = () =>
  screen
    .getAllByRole('radio')
    .filter((r) => r.getAttribute('aria-checked') === 'true')
    .map((r) => r.textContent?.replace('♪', ''));

describe('the Jukebox menu', () => {
  it('lists every tune by name, the first ticked when none is set', () => {
    menu();
    expect(screen.getAllByRole('radio').map((r) => r.textContent?.replace('♪', ''))).toEqual(
      JUKEBOX_TUNES.map((t) => t.name),
    );
    expect(ticked()).toEqual(['Lo-fi Lounge']);
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('');
  });

  it('sets a tune when one is picked, and nothing when the ticked one is', () => {
    const set = menu('tune:jazz');
    expect(ticked()).toEqual(['Blue Room']);
    fireEvent.click(screen.getByRole('radio', { name: /Blue Room/ }));
    expect(set).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('radio', { name: /Neon Drive/ }));
    expect(set).toHaveBeenCalledWith('tune:synthpop');
  });

  it('shows a link in the field with no tune ticked, and a tune replaces it', () => {
    const set = menu('https://example.com/a.mp3');
    expect(ticked()).toEqual([]);
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('https://example.com/a.mp3');
    fireEvent.click(screen.getByRole('radio', { name: /Drift/ }));
    expect(set).toHaveBeenCalledWith('tune:ambient');
  });

  it('sets a typed link, and Clear goes back to the first tune', () => {
    const set = menu('tune:chip');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'example.com/b.ogg' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set' }));
    expect(set).toHaveBeenCalledWith('https://example.com/b.ogg');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(set).toHaveBeenLastCalledWith(undefined);
  });
});

// docs/specs/004-interface-design/design-principles.md "A key that confirms a word is the input method's".
describe('the Jukebox link and an input method', () => {
  it('leaves Enter to an input method that is composing a word', () => {
    const set = menu('tune:chip');
    const field = screen.getByRole('textbox');
    fireEvent.change(field, { target: { value: 'example.com/きょく.ogg' } });
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(field, { key: 'Enter', keyCode: 229 });
    expect(set).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(set).toHaveBeenCalledWith('https://example.com/きょく.ogg');
  });
});
