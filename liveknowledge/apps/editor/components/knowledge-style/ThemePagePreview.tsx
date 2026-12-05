// A theme's small page of writing (lib/knowledge-style/look-page-preview.ts), drawn from the builder's own SVG: the one
// place it is fed through the escape hatch (packages/ui trusted-types-sinks.test.ts "builderMarkup"). The Colours
// panel's theme cards and the welcome wizard's Choose a Theme both draw it here.
import { builtMarkup, htmlProps } from '@liveworkspace/trusted-types';

export function ThemePagePreview({
  preview,
  className,
}: {
  preview: { markup: string; paper: string };
  /** The card's size: its height or aspect, and width. */
  className: string;
}) {
  return (
    <span
      aria-hidden
      className={`block overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full ${className}`}
      style={{ backgroundColor: preview.paper }}
      {...htmlProps(builtMarkup(preview.markup))}
    />
  );
}
