import { describe, expect, it, vi } from 'vitest';
import { ASK_PARAM_MAX, takeAskParam } from './ask-param';

function fakeWindow(href: string) {
  const history = { state: { k: 1 }, replaceState: vi.fn() };
  return {
    win: { location: { href } as Location, history: history as unknown as History },
    history,
  };
}

describe('takeAskParam', () => {
  it('takes the question and drops ask from the address, keeping the view and the page', () => {
    const { win, history } = fakeWindow(
      'https://x.test/documents/kb1?view=ask&ask=How%20do%20I%20deploy%3F#t=p1',
    );
    expect(takeAskParam(win)).toBe('How do I deploy?');
    expect(history.replaceState).toHaveBeenCalledWith({ k: 1 }, '', '/documents/kb1?view=ask#t=p1');
  });

  it('is null with no ask, and leaves the address alone', () => {
    const { win, history } = fakeWindow('https://x.test/documents/kb1?view=ask');
    expect(takeAskParam(win)).toBeNull();
    expect(history.replaceState).not.toHaveBeenCalled();
  });

  it('removes a blank ask and asks nothing', () => {
    const { win, history } = fakeWindow('https://x.test/documents/kb1?view=ask&ask=%20%20');
    expect(takeAskParam(win)).toBeNull();
    expect(history.replaceState).toHaveBeenCalledOnce();
  });

  it('caps a long question', () => {
    const { win } = fakeWindow(`https://x.test/d?ask=${'a'.repeat(ASK_PARAM_MAX + 50)}`);
    expect(takeAskParam(win)).toHaveLength(ASK_PARAM_MAX);
  });
});
