// Small pure helpers for the canvas chrome, lifted out of Canvas.tsx so
// they're unit-testable: the button-popover anchor math and the
// cursor-class decision. Both are referentially transparent — geometry
// / flags in, value out — with no React or DOM dependency.

export type DockAnchor = { left: number; top: number; arrowOffset: number; bottom?: number };

export function computeDockAnchor(
  btnRect: { left: number; top?: number; bottom: number; width: number },
  canvasRect: { left: number; top: number; width: number; height?: number },
  popoverWidth: number,
  from: 'button' | 'above',
): DockAnchor {
  const centerX = btnRect.left + btnRect.width / 2 - canvasRect.left;
  const bottomY = btnRect.bottom - canvasRect.top;
  // Tucked in by the chrome's 16 px gutter at the right, so a popover lines up with the bottom-right cluster it opens
  // above (docs/specs/007-editor/editor-app.md).
  const rightTucked = canvasRect.width - popoverWidth - 16;
  const left = Math.max(8, Math.min(btnRect.left - canvasRect.left, rightTucked));
  const arrowOffset = Math.max(14, Math.min(popoverWidth - 14, centerX - left));
  if (from === 'above') {
    const bottom = (canvasRect.height ?? 0) - ((btnRect.top ?? btnRect.bottom) - canvasRect.top);
    return { left, top: bottomY, arrowOffset, bottom };
  }
  return { left, top: bottomY, arrowOffset };
}

// The Tailwind cursor class for the canvas surface, resolved from the
// current gesture + tool state. Order matters: an in-progress gesture
// (draw / pan / marquee) wins over the resting tool cursor, and holding
// Space (pan override) suppresses the tool cursors.
export function canvasCursorClass(input: {
  pendingDraw: boolean;
  pan: boolean;
  marquee: boolean;
  canvasTool: string;
  spaceHeld: boolean;
}): string {
  const { pendingDraw, pan, marquee, canvasTool, spaceHeld } = input;
  if (pendingDraw) return 'cursor-crosshair';
  if (pan) return 'cursor-grabbing';
  if (marquee) return 'cursor-crosshair';
  // Avatar mode (docs/specs/008-canvas/avatar-mode.md): every click is "walk over there", so the pointer
  // cursor is the honest affordance. Space still pans, so defer to grab.
  if (canvasTool === 'avatar' && !spaceHeld) return 'cursor-pointer';
  if (canvasTool === 'pan' && !spaceHeld) return 'cursor-grab';
  if (canvasTool === 'select') return 'cursor-crosshair';
  return 'cursor-grab';
}
