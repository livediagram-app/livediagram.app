// A Window's View (docs/specs/009-elements/room-builder.md "Window", "Its View"): what its glass shows. Auto (nothing
// stored) is the Space's own view, the city or the countryside on Grass; the four scenes pick one for that window; See
// Through shows no view, only clear glass. Pure: the data, its default and the patch the setter writes.

/** The views a window stores. */
export const WINDOW_VIEWS = ['see-through', 'city', 'country', 'sea', 'mountains'] as const;
export type StoredWindowView = (typeof WINDOW_VIEWS)[number];
/** A window's View as the settings show it: Auto when nothing is stored. */
export type WindowView = 'auto' | StoredWindowView;

/** The settings' tiles, in order: Auto first (the default), the scenes, then See Through. */
export const WINDOW_VIEW_CHOICES: readonly WindowView[] = [
  'auto',
  'city',
  'country',
  'sea',
  'mountains',
  'see-through',
];

export const WINDOW_VIEW_LABELS: Record<WindowView, string> = {
  auto: 'Auto',
  city: 'City',
  country: 'Countryside',
  sea: 'Sea',
  mountains: 'Mountains',
  'see-through': 'See Through',
};

/** Each tile's hover card description. */
export const WINDOW_VIEW_HINTS: Record<WindowView, string> = {
  auto: "The Space's own view: the city, or the countryside on a Grass Space",
  city: 'A city skyline, its windows lit after dark',
  country: 'Rolling hills, trees and a farmhouse',
  sea: 'Blue water to the horizon, boats lit after dark',
  mountains: 'Snow-capped peaks over dark pine foothills',
  'see-through': 'Clear glass: see the Space through it',
};

export function isWindowView(v: unknown): v is StoredWindowView {
  return typeof v === 'string' && (WINDOW_VIEWS as readonly string[]).includes(v);
}

/** A window's View: what it stores, or Auto when nothing (or something unknown) is stored. */
export function windowViewOf(el: { windowView?: unknown }): WindowView {
  return isWindowView(el.windowView) ? el.windowView : 'auto';
}

/** The patch a View writes: Auto clears the field, so a window keeps today's look. */
export function windowViewPatch(view: WindowView): { windowView: StoredWindowView | undefined } {
  return { windowView: view === 'auto' ? undefined : view };
}

/** The scene a window draws once Auto is settled by the Space's floor; null for See Through. */
export function windowScene(
  view: WindowView,
  grassSpace: boolean,
): Exclude<StoredWindowView, 'see-through'> | null {
  if (view === 'see-through') return null;
  if (view === 'auto') return grassSpace ? 'country' : 'city';
  return view;
}
