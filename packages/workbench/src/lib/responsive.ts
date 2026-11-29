import { LIVE_EMBED_LAYOUT_FRAME, LIVE_EMBED_LAYOUT_PARAM } from './editor-surface';

// Single source of truth for "is this a mobile viewport?" used by
// JS code paths that can't rely on Tailwind's `sm:` CSS variant
// alone (default state in a useState initializer, conditional
// branches in a useEffect, etc.). Matches Tailwind's `sm`
// breakpoint at 640px so JS and CSS gates flip together.
//
// Two helpers, one purpose:
//   - `isMobileViewportSync()` runs during render / inside
//     useEffect bodies. Guards against SSR / static-export's
//     first pass where `window` is undefined.
//   - `MOBILE_BREAKPOINT_PX` is exported for callers that need
//     the raw threshold (e.g. legacy `innerWidth` comparisons
//     that haven't been migrated, or use a different operator).
//
// Touch-device detection (`(hover: none)`) is a different concept
// and lives in the `useCoarsePointer` hook, for the places where the
// COPY has to name the gesture ("double-tap" vs "double-click"): a
// tablet is a wide viewport and still touch-only, so neither helper
// here can answer it.

export const MOBILE_BREAKPOINT_PX = 640;

// A phone held sideways is wide (844px) but short, and was laid out as a desktop: the floating
// panels covered its 286px of canvas. So a phone is also a touch screen under 500px tall
// (docs/specs/007-editor/editor-app.md "Mobile chrome"). A desktop window that short has a fine
// pointer, and a tablet is taller, so neither is caught. The CSS twin is the `phone:` variant
// (app/globals.css), which must state the same query.
export const PHONE_MAX_HEIGHT_PX = 500;
// Its two halves: the width alone counts in a frame laid out by its width (isFrameLayout below).
export const PHONE_WIDTH_MEDIA_QUERY = `(max-width: ${MOBILE_BREAKPOINT_PX - 1}px)`;
export const PHONE_SHORT_TOUCH_MEDIA_QUERY = `(pointer: coarse) and (max-height: ${PHONE_MAX_HEIGHT_PX - 1}px)`;
export const PHONE_MEDIA_QUERY = `${PHONE_WIDTH_MEDIA_QUERY}, ${PHONE_SHORT_TOUCH_MEDIA_QUERY}`;

// A phone held sideways, alone: the short-touch half of PHONE_MEDIA_QUERY, in landscape. There the
// header and the tab bar fold away so the canvas fills the screen (docs/specs/007-editor/editor-app.md
// "A phone held sideways"). `orientation: landscape` keeps an upright phone whose layout shrinks for
// its keyboard from folding mid-typing. The CSS twin is the `landscape-phone:` variant (app/globals.css).
export const LANDSCAPE_PHONE_MEDIA_QUERY = `(pointer: coarse) and (orientation: landscape) and (max-height: ${PHONE_MAX_HEIGHT_PX - 1}px)`;

// A frame laid out by its width alone (liveworkspace/docs/specs/004-index/live-embeds.md "Laid out by its frame"): a
// live embed's host that scales the frame onto a face of its own asks with `layout=frame`. There a short frame on a
// touch device is no phone held sideways: only the width counts. Marked on `<html>` (FRAME_LAYOUT_ATTR) once the page
// loads, so the `phone:` CSS variants see it and it outlasts the frame's own navigation.
export const FRAME_LAYOUT_ATTR = 'data-frame-layout';

/** Whether this address asks to be laid out by its frame: a workbench page with `layout=frame`. */
export function frameLayoutAsked(place: { pathname: string; search: string }): boolean {
  return (
    place.pathname.startsWith('/embed/workbench') &&
    new URLSearchParams(place.search).get(LIVE_EMBED_LAYOUT_PARAM) === LIVE_EMBED_LAYOUT_FRAME
  );
}

/** Marks the page laid out by its frame when its address asks (each target's WorkbenchPage, in a layout effect). */
export function markFrameLayout(): void {
  if (typeof document === 'undefined' || !frameLayoutAsked(window.location)) return;
  document.documentElement.setAttribute(FRAME_LAYOUT_ATTR, '');
}

export function isFrameLayout(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !window.location)
    return false;
  return (
    document.documentElement.hasAttribute(FRAME_LAYOUT_ATTR) || frameLayoutAsked(window.location)
  );
}

/** PHONE_MEDIA_QUERY, or its width half alone in a frame laid out by its width. */
export function phoneMediaQuery(): string {
  return isFrameLayout() ? PHONE_WIDTH_MEDIA_QUERY : PHONE_MEDIA_QUERY;
}

/** LANDSCAPE_PHONE_MEDIA_QUERY, or nothing in a frame laid out by its width. */
export function landscapePhoneMediaQuery(): string {
  return isFrameLayout() ? 'not all' : LANDSCAPE_PHONE_MEDIA_QUERY;
}

export function isMobileViewportSync(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.(phoneMediaQuery()).matches ?? false;
}

// A touch-first screen (livediagram's docs/specs/007-editor/editor-modes.md "The tool a mode starts with"): its main
// pointer is a finger (coarse, no hover) and nothing fine is attached. An iPad or an Android tablet, at any width; not
// a touchscreen laptop (its trackpad is fine), nor an iPad with a trackpad or mouse attached. Media queries only,
// never the user agent.
export const TOUCH_FIRST_MEDIA_QUERY = '(pointer: coarse) and (hover: none)';
export const FINE_POINTER_MEDIA_QUERY = '(any-pointer: fine)';

export function isTouchFirstSync(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return (
    window.matchMedia(TOUCH_FIRST_MEDIA_QUERY).matches &&
    !window.matchMedia(FINE_POINTER_MEDIA_QUERY).matches
  );
}
