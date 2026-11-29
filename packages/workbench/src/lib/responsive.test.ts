// @vitest-environment jsdom
// A touch-first screen (livediagram's docs/specs/007-editor/editor-modes.md "The tool a mode starts with"): a finger is
// the main pointer and nothing fine is attached. Media queries only.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FINE_POINTER_MEDIA_QUERY,
  FRAME_LAYOUT_ATTR,
  frameLayoutAsked,
  isFrameLayout,
  isMobileViewportSync,
  LANDSCAPE_PHONE_MEDIA_QUERY,
  landscapePhoneMediaQuery,
  markFrameLayout,
  PHONE_MEDIA_QUERY,
  phoneMediaQuery,
  isTouchFirstSync,
  TOUCH_FIRST_MEDIA_QUERY,
} from './responsive';

const before = window.matchMedia;
const device = (matching: readonly string[]) => {
  window.matchMedia = vi.fn((q: string) => ({ matches: matching.includes(q) }) as MediaQueryList);
};
afterEach(() => {
  window.matchMedia = before;
  document.documentElement.removeAttribute(FRAME_LAYOUT_ATTR);
  window.history.replaceState(null, '', '/');
});

describe('isTouchFirstSync', () => {
  it('is an iPad or tablet worked by finger alone', () => {
    device([TOUCH_FIRST_MEDIA_QUERY]);
    expect(isTouchFirstSync()).toBe(true);
  });

  it('is not one with a trackpad or mouse attached, nor a touchscreen laptop', () => {
    device([TOUCH_FIRST_MEDIA_QUERY, FINE_POINTER_MEDIA_QUERY]);
    expect(isTouchFirstSync()).toBe(false);
  });

  it('is not a desktop, nor a browser without media queries', () => {
    device([FINE_POINTER_MEDIA_QUERY]);
    expect(isTouchFirstSync()).toBe(false);
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    expect(isTouchFirstSync()).toBe(false);
  });
});

// liveworkspace/docs/specs/004-index/live-embeds.md "Laid out by its frame": a face's frame lays out by its width alone.
describe('a frame laid out by its width', () => {
  it('is asked by a workbench address with layout=frame, nothing else', () => {
    expect(
      frameLayoutAsked({ pathname: '/embed/workbench', search: '?d=p1&live=1&layout=frame' }),
    ).toBe(true);
    expect(frameLayoutAsked({ pathname: '/embed/workbench', search: '?d=p1&live=1' })).toBe(false);
    expect(frameLayoutAsked({ pathname: '/project/p1', search: '?layout=frame' })).toBe(false);
  });

  it('counts the width alone, kept on the page through its own navigation', () => {
    expect(phoneMediaQuery()).toBe(PHONE_MEDIA_QUERY);
    expect(landscapePhoneMediaQuery()).toBe(LANDSCAPE_PHONE_MEDIA_QUERY);
    window.history.replaceState(null, '', '/embed/workbench?d=p1&live=1&layout=frame');
    markFrameLayout();
    expect(document.documentElement.hasAttribute(FRAME_LAYOUT_ATTR)).toBe(true);
    window.history.replaceState(null, '', '/embed/workbench/project/p2');
    expect(isFrameLayout()).toBe(true);
    expect(phoneMediaQuery()).toBe('(max-width: 639px)');
    expect(landscapePhoneMediaQuery()).toBe('not all');
    // A touch screen 160 px tall, 800 px wide: no phone.
    device([PHONE_MEDIA_QUERY]);
    expect(isMobileViewportSync()).toBe(false);
  });

  it('marks nothing on an address that does not ask', () => {
    window.history.replaceState(null, '', '/embed/workbench?d=p1&live=1');
    markFrameLayout();
    expect(isFrameLayout()).toBe(false);
    device([PHONE_MEDIA_QUERY]);
    expect(isMobileViewportSync()).toBe(true);
  });
});
