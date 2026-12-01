import { describe, expect, it, vi } from 'vitest';
import { canGoBack, goBack } from './go-back';

function fakeWindow({
  navigation,
  length = 1,
  referrer = '',
}: {
  navigation?: { canGoBack?: boolean };
  length?: number;
  referrer?: string;
}) {
  const back = vi.fn();
  const win = {
    navigation,
    history: { length, back },
    document: { referrer },
  } as unknown as Window;
  return { win, back };
}

describe('the Explorer header Back', () => {
  it('goes back through the browser when the Navigation API says there is a page behind', () => {
    const { win, back } = fakeWindow({ navigation: { canGoBack: true } });
    const fallback = vi.fn();
    goBack(fallback, win);
    expect(back).toHaveBeenCalledOnce();
    expect(fallback).not.toHaveBeenCalled();
  });

  it('goes back to a page that linked here (another app) with history behind it', () => {
    const { win } = fakeWindow({
      navigation: { canGoBack: false },
      length: 3,
      referrer: 'https://www.livediagram.app/',
    });
    expect(canGoBack(win)).toBe(true);
  });

  it('steps up to the level above on a page opened fresh', () => {
    const { win, back } = fakeWindow({ length: 1 });
    const fallback = vi.fn();
    goBack(fallback, win);
    expect(back).not.toHaveBeenCalled();
    expect(fallback).toHaveBeenCalledOnce();
  });

  it('never leaves through Back with no referrer, even with history (a new tab typed in)', () => {
    expect(canGoBack(fakeWindow({ length: 4 }).win)).toBe(false);
  });
});
