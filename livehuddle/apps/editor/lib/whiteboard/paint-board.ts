// A Whiteboard's marks onto a 2D canvas (docs/specs/009-elements/whiteboard.md "In 3D", "The drawing view"; blueprint
// "Files"): one painter for the 3D face's texture and the downloaded PNG, so the board looks the same in both. The
// board's own 640 x 400 units are scaled to the canvas; highlighters go under the pens and labels, as the SVG draws
// them (whiteboardMarksSvg).

import {
  BOARD_H,
  BOARD_W,
  HIGHLIGHTER_OPACITY,
  LABEL_SIZE,
  strokePathD,
  strokeWidth,
  WHITEBOARD_INK_HEX,
  WHITEBOARD_TONES,
  type WhiteboardMark,
} from '@livehuddle/document';
import { downloadBlob } from '@liveworkspace/workbench/lib/download-blob';

/** The 2D context calls the painter makes: a canvas's, or a test's stand-in. */
export type BoardContext = Pick<
  CanvasRenderingContext2D,
  | 'save'
  | 'restore'
  | 'setTransform'
  | 'fillRect'
  | 'stroke'
  | 'fillText'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'lineJoin'
  | 'globalAlpha'
  | 'font'
>;

/** Builds a path from an SVG path string (Path2D in a browser). */
export type MakePath = (d: string) => Path2D;

const browserPath: MakePath = (d) => new Path2D(d);

/** Paints the board's surface and its marks over a `width` by `height` canvas. */
export function paintBoard(
  ctx: BoardContext,
  marks: readonly WhiteboardMark[] | undefined,
  width: number,
  height: number,
  makePath: MakePath = browserPath,
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = WHITEBOARD_TONES.surface;
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(width / BOARD_W, 0, 0, height / BOARD_H, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const list = marks ?? [];
  // Two passes, so the highlighter's wash lies under every pen line and label whatever the order they came in.
  for (const pass of ['highlighter', 'over'] as const) {
    for (const m of list) {
      if ((m.tool === 'highlighter') !== (pass === 'highlighter')) continue;
      const ink = WHITEBOARD_INK_HEX[m.ink];
      if (m.tool === 'text') {
        ctx.globalAlpha = 1;
        ctx.fillStyle = ink;
        ctx.font = `600 ${LABEL_SIZE}px system-ui, sans-serif`;
        ctx.fillText(m.text, m.x, m.y);
        continue;
      }
      ctx.globalAlpha = m.tool === 'highlighter' ? HIGHLIGHTER_OPACITY : 1;
      ctx.strokeStyle = ink;
      ctx.lineWidth = strokeWidth(m);
      ctx.stroke(makePath(strokePathD(m)));
    }
  }
  ctx.restore();
}

/** The board as a PNG file, `scale` canvas px per board unit, and a name for it. */
export async function boardPng(
  marks: readonly WhiteboardMark[] | undefined,
  scale = 2,
): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = BOARD_W * scale;
  canvas.height = BOARD_H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  paintBoard(ctx, marks, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

/** Downloads the board as `Whiteboard.png`; false when the browser could not draw it. */
export async function downloadBoardPng(
  marks: readonly WhiteboardMark[] | undefined,
  name = 'Whiteboard',
): Promise<boolean> {
  const blob = await boardPng(marks);
  if (!blob) return false;
  downloadBlob(blob, `${name}.png`);
  return true;
}
