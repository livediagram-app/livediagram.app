// Where the walk stick stands and what steps aside for it (docs/specs/008-canvas/avatar-mode.md "Walking",
// blueprints/walk-stick.md): it is an item of the bottom-right cluster's row while walking, on every device (Work
// Tracker 1560). A desktop's row keeps its view dial, the stick just left of it; a phone's row gives the stick its
// corner, Turn Left, Turn Right and Fit stepping aside while walking (Work Tracker 1561). Pure: CanvasChrome decides
// with it.

/** Where the stick goes in the row: before the view dial (desktop), or alone in the corner (phone). */
type StickPlace = 'beside-dial' | 'corner';

export function walkStickCorner(m: {
  /** The phone layout (useIsMobileViewport: the narrow-viewport switch the rest of the canvas chrome uses). */
  phone: boolean;
  /** The canvas tool is the walk. */
  walking: boolean;
  /** The avatar palette is up: so not in an embed, over Start a Space or while editing. */
  avatarStripShown: boolean;
}): { stick: StickPlace | null; phoneTurnAndFit: boolean } {
  const stick = m.avatarStripShown ? (m.phone ? 'corner' : 'beside-dial') : null;
  return { stick, phoneTurnAndFit: m.phone && !m.walking };
}
