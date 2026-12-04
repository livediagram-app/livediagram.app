// Building the livediagram element for a classified draw.io vertex
// (docs/specs/020-import-export/blueprints/drawio-import.md steps 9-14):
// shapes, text, notes, lines, images, icons, frames and labelled boxes.
// Containers with a meaning (lanes, entities, tables) live in containers.ts.

import {
  ICON_SIZE_PX,
  ACTOR_FIGURE_HEIGHT,
  ACTOR_VIEWBOX,
  PADDING_PX,
  actorNameRoom,
  bpmnNameSitsUnder,
  labelFontPx,
  type ArrowElement,
  type Element,
  type IconSize,
  type ImageElement,
  type ShapeElement,
  type StickyElement,
  type TextElement,
  type TextSize,
} from '@livediagram/document';
import type { ImportImageRequest } from '@liveworkspace/workbench/lib/import-images/types';
import type { DrawioCell, Rect } from './cells';
import { requestDataUrlImage } from './images';
import { cellLabel } from './label';
import { hexOf } from './colour';
import { noteStickyColours } from './sticky-colour';
import { DRAWIO_CAPTION_LINE_PX, DRAWIO_CAPTION_PADDING_PX } from './limits';
import { shapeTurn, type VertexClass } from './shapes';
import { shapeName } from './style';
import { labelTextWidth } from './text-size';
import { boxedProps, radiusPreset, textProps, type ConvertContext } from './vertex-props';

export type PageContext = ConvertContext & {
  images: ImportImageRequest[];
  /** One key per distinct embedded image, across the whole import. */
  imageKeys: Map<string, string>;
};

type BuiltVertex = Element | null;

const LABEL = { scale: 'label', rich: true, outsideMovesIn: true } as const;

function buildShape(
  cell: DrawioCell,
  rect: Rect,
  cls: Extract<VertexClass, { kind: 'shape' }>,
  ctx: PageContext,
  id: string,
): ShapeElement {
  const turn = shapeTurn(cell, cls.shape);
  if (cls.approximated || turn.approximated) ctx.tally.add('shape-approximated');
  const box = turn.swap
    ? {
        x: rect.x + (rect.width - rect.height) / 2,
        y: rect.y + (rect.height - rect.width) / 2,
        width: rect.height,
        height: rect.width,
      }
    : rect;
  const { rotation: own, ...props } = boxedProps(cell, ctx);
  const rotation = ((own ?? 0) + turn.rotation) % 360;
  if (cell.style.str('image')) ctx.tally.add('image-unavailable');
  // A UML actor's name sits under the figure, like an icon's caption.
  const vside = cell.style.str('verticalLabelPosition');
  const actorCaption = cls.shape === 'actor' && (vside === 'bottom' || vside === 'top');
  // A caption under the figure sits on the canvas, not on the figure's fill.
  const text = textProps(cell, ctx, {
    ...LABEL,
    ...(actorCaption ? {} : { onFill: props.fillColor }),
    outsideMovesIn: !actorCaption,
    boxHeight: box.height,
  });
  const caption = actorCaption ? actorCaptionBox(cell, box, text, ctx) : null;
  // A BPMN event's, gateway's or data element's name sits under it as its own text (convert-page's caption), as BPMN
  // writes it; the symbol keeps no label.
  const nameOutside = !!cls.bpmn && bpmnNameSitsUnder(cls.bpmn) && labelSitsOutside(cell);
  return {
    id,
    type: 'shape',
    shape: cls.shape,
    ...(caption ? caption.box : box),
    ...props,
    ...(rotation !== 0 ? { rotation } : {}),
    ...(cls.shape === 'square'
      ? { borderRadius: radiusPreset(cell.style, rect.width, rect.height) }
      : {}),
    // draw.io rings an end state with a heavy outline.
    ...(shapeName(cell.style) === 'endState' ? { strokeWidth: 'thick' as const } : {}),
    ...text,
    ...(caption ? { textAlignX: caption.textAlignX, textAlignY: caption.textAlignY } : {}),
    ...(cls.bpmn ? { bpmn: cls.bpmn } : {}),
    ...(nameOutside ? { label: '' } : {}),
  };
}

function buildText(cell: DrawioCell, rect: Rect, ctx: PageContext, id: string): TextElement {
  const { fillColor, strokeColor, opacity, rotation, locked, link, note } = boxedProps(cell, ctx);
  return {
    id,
    type: 'text',
    ...rect,
    ...(fillColor && fillColor !== 'transparent' ? { fillColor } : {}),
    ...(strokeColor ? { strokeColor } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(rotation !== undefined ? { rotation } : {}),
    ...(locked ? { locked } : {}),
    ...(link ? { link } : {}),
    ...(note ? { note } : {}),
    ...textProps(cell, ctx, { ...LABEL, onFill: fillColor, boxHeight: rect.height }),
  };
}

// A note keeps a sticky's colours: its fill (before the paper rule) as the nearest sticky preset,
// with that preset's ink unless the label has a colour of its own (blueprint step 10.13).
function buildSticky(cell: DrawioCell, rect: Rect, ctx: PageContext, id: string): StickyElement {
  const { strokeColor, opacity, rotation, shadow, locked, link, note } = boxedProps(cell, ctx);
  const own = hexOf(cell.style.str('fillColor'));
  const preset = own ? noteStickyColours(own) : null;
  const text = textProps(cell, ctx, {
    scale: 'note',
    rich: true,
    outsideMovesIn: true,
    boxHeight: rect.height,
  });
  return {
    id,
    type: 'sticky',
    ...rect,
    ...(preset ? { fillColor: preset.fillColor } : {}),
    ...(strokeColor ? { strokeColor } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(rotation !== undefined ? { rotation } : {}),
    ...(shadow ? { shadow } : {}),
    ...(locked ? { locked } : {}),
    ...(link ? { link } : {}),
    ...(note ? { note } : {}),
    ...text,
    ...(preset && !text.textColor ? { textColor: preset.textColor } : {}),
  };
}

// A vertex drawn as a line: a headless arrow across the box's middle,
// vertical when draw.io turned it north or south.
// A curly bracket (`spine`) is the line down its middle: vertical unless turned north or south.
function buildLine(
  cell: DrawioCell,
  rect: Rect,
  ctx: PageContext,
  id: string,
  spine = false,
): ArrowElement {
  const direction = cell.style.str('direction');
  const turned = direction === 'north' || direction === 'south';
  const vertical = spine ? !turned : turned;
  if (spine) ctx.tally.add('shape-approximated');
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const { strokeColor, strokeStyle, opacity, locked, link } = boxedProps(cell, ctx);
  const text = textProps(cell, ctx, { scale: 'arrow', rich: false, outsideMovesIn: false });
  return {
    id,
    type: 'arrow',
    from: vertical ? { kind: 'free', x: cx, y: rect.y } : { kind: 'free', x: rect.x, y: cy },
    to: vertical
      ? { kind: 'free', x: cx, y: rect.y + rect.height }
      : { kind: 'free', x: rect.x + rect.width, y: cy },
    arrowEnds: 'none',
    ...(strokeColor ? { strokeColor } : {}),
    strokeWidth: cell.style.num('strokeWidth') ?? 1,
    ...(strokeStyle ? { strokeStyle } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(locked ? { locked } : {}),
    ...(link ? { link } : {}),
    ...(text.label ? { label: text.label, textSize: text.textSize } : {}),
  };
}

function buildImage(cell: DrawioCell, rect: Rect, ctx: PageContext, id: string): ImageElement {
  const source = cell.style.str('image') ?? '';
  if (source.startsWith('data:')) {
    requestDataUrlImage(ctx, id, source, { width: rect.width, height: rect.height });
  } else {
    // A web or library URL: never fetched from a third party.
    ctx.tally.add('image-unavailable');
  }
  const { opacity, rotation, locked, link, note } = boxedProps(cell, ctx);
  const alt = cellLabel(cell).plain;
  return {
    id,
    type: 'image',
    imageId: null,
    ...rect,
    ...(alt ? { alt } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(rotation !== undefined ? { rotation } : {}),
    ...(locked ? { locked } : {}),
    ...(link ? { link } : {}),
    ...(note ? { note } : {}),
  };
}

/** Whether draw.io draws the cell's label outside its box (beside, above or below it). */
function labelSitsOutside(cell: DrawioCell): boolean {
  const side = cell.style.str('labelPosition');
  const vside = cell.style.str('verticalLabelPosition');
  return side === 'left' || side === 'right' || vside === 'top' || vside === 'bottom';
}

/**
 * An image's label drawn outside it in draw.io (below by default): a `text` element in the band the
 * caption needs on that side; null when the label is empty or sits on the picture.
 */
export function buildImageCaption(
  cell: DrawioCell,
  rect: Rect,
  ctx: PageContext,
  id: string,
): TextElement | null {
  const side = cell.style.str('labelPosition');
  const vside = cell.style.str('verticalLabelPosition');
  const outside = labelSitsOutside(cell);
  const text = textProps(cell, ctx, { ...LABEL, outsideMovesIn: false });
  if (!outside || !text.label) return null;
  const { box, textAlignX, textAlignY } = captionBox(cell, rect, text.label, text.textSize, ctx);
  const band: Rect =
    side === 'left'
      ? { x: box.x, y: rect.y, width: rect.x - box.x, height: rect.height }
      : side === 'right'
        ? { x: rect.x + rect.width, y: rect.y, width: box.width - rect.width, height: rect.height }
        : vside === 'top'
          ? { x: box.x, y: box.y, width: box.width, height: rect.y - box.y }
          : {
              x: box.x,
              y: rect.y + rect.height,
              width: box.width,
              height: box.height - rect.height,
            };
  return {
    id,
    type: 'text',
    ...band,
    ...text,
    textAlignX: side === 'left' ? 'right' : side === 'right' ? 'left' : textAlignX,
    textAlignY: vside === 'top' ? 'bottom' : vside === 'bottom' ? 'top' : textAlignY,
  };
}

const ICON_SIZES: readonly IconSize[] = ['sm', 'md', 'lg', 'xl'];
const nearestIconSize = (px: number): IconSize =>
  ICON_SIZES.reduce((best, k) =>
    Math.abs(ICON_SIZE_PX[k] - px) < Math.abs(ICON_SIZE_PX[best] - px) ? k : best,
  );

type CaptionBox = {
  box: Rect;
  textAlignX: NonNullable<ShapeElement['textAlignX']>;
  textAlignY: NonNullable<ShapeElement['textAlignY']>;
};

// The room a caption needs across, in draw.io units (the page scale turns them into canvas px): its
// longest line set in the label face, with a character to spare, the label's own padding both sides,
// and the caption padding.
function captionWidth(lines: string[], textSize: TextSize | undefined, scale: number): number {
  const px = labelFontPx(textSize);
  const chars = Math.max(...lines.map((l) => l.length)) + 1;
  return (labelTextWidth(chars, px) + 2 * PADDING_PX.sm) / scale + DRAWIO_CAPTION_PADDING_PX;
}

// An icon or actor carries its label OUTSIDE its figure in draw.io (below by
// default); livediagram keeps the caption inside the element's box, beside the
// figure. So the box grows by the caption towards its side (blueprint step 14):
// by a line per line above or below, widening about its centre to hold the
// longest line unwrapped, or by the line's width beside it.
function captionBox(
  cell: DrawioCell,
  rect: Rect,
  label: string | undefined,
  textSize: TextSize | undefined,
  ctx: PageContext,
): CaptionBox {
  const box = { ...rect };
  const lines = label ? label.split('\n') : [];
  if (lines.length === 0) return { box, textAlignX: 'center', textAlignY: 'bottom' };
  const side = cell.style.str('labelPosition');
  const vside = cell.style.str('verticalLabelPosition');
  const across = captionWidth(lines, textSize, ctx.scale ?? 1);
  if (side === 'left' || side === 'right') {
    box.width += across;
    if (side === 'left') box.x -= across;
    return { box, textAlignX: side, textAlignY: 'middle' };
  }
  const grow = lines.length * DRAWIO_CAPTION_LINE_PX;
  box.height += grow;
  if (vside === 'top') box.y -= grow;
  const wide = across;
  if (wide > box.width) {
    box.x -= (wide - box.width) / 2;
    box.width = wide;
  }
  return { box, textAlignX: 'center', textAlignY: vside === 'top' ? 'top' : 'bottom' };
}

// An actor's name under its figure: the box grows by the room the canvas gives a name
// (`actorNameRoom`, in canvas px over the page scale) and is at least the figure's width, so the
// figure (fitted clear of the name, actor-figure.ts) keeps draw.io's height. A name above the figure
// keeps the generic caption box: the canvas only gives a name room below.
function actorCaptionBox(
  cell: DrawioCell,
  rect: Rect,
  text: { label?: string; textSize?: TextSize },
  ctx: PageContext,
): CaptionBox {
  if (cell.style.str('verticalLabelPosition') === 'top' || !text.label) {
    return captionBox(cell, rect, text.label, text.textSize, ctx);
  }
  const scale = ctx.scale ?? 1;
  const height =
    rect.height + actorNameRoom({ label: text.label, textSize: text.textSize }) / scale;
  const figure = (rect.height * ACTOR_VIEWBOX.width) / ACTOR_FIGURE_HEIGHT;
  const width = Math.max(
    rect.width,
    figure,
    captionWidth(text.label.split('\n'), text.textSize, scale),
  );
  return {
    box: { x: rect.x + (rect.width - width) / 2, y: rect.y, width, height },
    textAlignX: 'center',
    textAlignY: 'bottom',
  };
}

function buildIcon(
  cell: DrawioCell,
  rect: Rect,
  cls: Extract<VertexClass, { kind: 'icon' }>,
  ctx: PageContext,
  id: string,
): ShapeElement {
  ctx.tally.add('icon-substituted');
  const text = textProps(cell, ctx, { scale: 'label', rich: false, outsideMovesIn: false });
  const label = text.label ?? cls.caption;
  const { box, textAlignX, textAlignY } = captionBox(cell, rect, label, text.textSize, ctx);
  const {
    strokeColor: stroke,
    fillColor,
    opacity,
    rotation,
    locked,
    link,
    note,
  } = boxedProps(cell, ctx);
  // A mark (a cross, a tick) is a filled stencil: its colour is the fill when it has no stroke.
  const strokeColor = stroke ?? (fillColor && fillColor !== 'transparent' ? fillColor : undefined);
  return {
    id,
    type: 'shape',
    shape: 'icon',
    iconId: cls.iconId,
    ...box,
    ...(cls.tech
      ? nearestIconSize(Math.min(rect.width, rect.height)) !== 'md'
        ? { iconSize: nearestIconSize(Math.min(rect.width, rect.height)) }
        : {}
      : strokeColor
        ? { strokeColor }
        : {}),
    ...(opacity !== undefined ? { opacity } : {}),
    ...(rotation !== undefined ? { rotation } : {}),
    ...(locked ? { locked } : {}),
    ...(link ? { link } : {}),
    ...(note ? { note } : {}),
    // No caption colour: vendor stencils hard-code one for white paper, which
    // disappears on a dark canvas; the caption takes the theme's text colour.
    ...(label ? { label } : {}),
    ...(text.textBold ? { textBold: true } : {}),
    textSize: text.textSize,
    textAlignX,
    textAlignY,
  };
}

function buildFrame(
  cell: DrawioCell,
  rect: Rect,
  approximated: boolean,
  ctx: PageContext,
  id: string,
): ShapeElement {
  if (approximated) ctx.tally.add('shape-approximated');
  const { fillColor: _fill, ...props } = boxedProps(cell, ctx);
  void _fill;
  const text = textProps(cell, ctx, { scale: 'label', rich: false, outsideMovesIn: false });
  return {
    id,
    type: 'shape',
    shape: 'frame',
    ...rect,
    ...props,
    ...(text.label ? { label: text.label } : {}),
    ...(text.textColor ? { textColor: text.textColor } : {}),
    textSize: text.textSize,
    // A container's title sits in its top corner, as the palette's frame does.
    textAlignX: text.textAlignX === 'right' ? 'right' : 'left',
    textAlignY: 'top',
    padding: 'lg',
  };
}

function buildUnmatched(
  cell: DrawioCell,
  rect: Rect,
  name: string,
  ctx: PageContext,
  id: string,
): ShapeElement {
  ctx.tally.add('shape-unmatched');
  ctx.tally.name('shape-unmatched', name);
  const props = boxedProps(cell, ctx);
  const text = textProps(cell, ctx, { ...LABEL, onFill: props.fillColor, boxHeight: rect.height });
  return {
    id,
    type: 'shape',
    shape: 'square',
    ...rect,
    ...props,
    borderRadius: radiusPreset(cell.style, rect.width, rect.height),
    ...text,
    ...(text.label ? {} : { label: name }),
  };
}

/** The element for a simple vertex; null for kinds built elsewhere. */
export function buildVertex(
  cell: DrawioCell,
  rect: Rect,
  cls: VertexClass,
  ctx: PageContext,
  id: string,
): BuiltVertex {
  switch (cls.kind) {
    case 'shape':
      return buildShape(cell, rect, cls, ctx, id);
    case 'text':
      if (cls.approximated) ctx.tally.add('shape-approximated');
      return buildText(cell, rect, ctx, id);
    case 'sticky':
      return buildSticky(cell, rect, ctx, id);
    case 'line':
      return buildLine(cell, rect, ctx, id, cls.spine === true);
    case 'image':
      return buildImage(cell, rect, ctx, id);
    case 'icon':
      return buildIcon(cell, rect, cls, ctx, id);
    case 'frame':
      return buildFrame(cell, rect, cls.approximated, ctx, id);
    case 'unmatched':
      return buildUnmatched(cell, rect, cls.name, ctx, id);
    default:
      return null;
  }
}
