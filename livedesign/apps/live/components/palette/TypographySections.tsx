'use client';

import { MenuAccordionSection } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { MenuTile, MenuTileGrid } from '@liveworkspace/workbench/components/primitives/MenuTiles';
import { onMouseHover } from '@liveworkspace/workbench/components/primitives/hover-preview';
import { FontGlyph } from '@liveworkspace/workbench/components/rich-text/rich-text-toolbar-icons';
import { DotsIcon, NonePaddingIcon, PaddingIcon } from './palette-icons';
import {
  TextSizeControl,
  type PresetPx,
} from '@liveworkspace/workbench/components/palette/TextSizeControl';
import { FONTS, legendFontPx, resolveFontStack } from '@livedesign/design';
import type { Padding, TextSize } from '@livedesign/design';
import { DisplayFontLibrary } from './DisplayFontLibrary';

// The typography controls — Font / Size / Padding — as three collapsible
// accordion sections, used by the element context menus' "Text" flyouts
// (single + multi selection) so both offer the same options with one
// implementation.
//
// The caller supplies the accordion open/close via `sectionProps(id)` (its own
// at-most-one-open state), the current values for the active-tile highlight,
// and the setters.

const TEXT_PADDING_OPTIONS: { key: Padding; label: string }[] = [
  { key: 'none', label: 'None' },
  { key: 'sm', label: 'Small' },
  { key: 'md', label: 'Medium' },
  { key: 'lg', label: 'Large' },
];

// A key's Text Size (docs/specs/009-elements/pie-chart.md): the one Text Size control with no Scale,
// since a key has no label to fit, for a menu section that owns a text size but not a label (a
// chart's key, a Legend card, a Sankey's labels). Its presets read the legend's own scale.
export function LegendTextSize(props: Omit<Parameters<typeof TextSizeControl>[0], 'withScale'>) {
  return <TextSizeControl {...props} presetPx={props.presetPx ?? legendFontPx} withScale={false} />;
}

type AccordionProps = {
  open: boolean;
  onToggle: () => void;
  flush?: boolean;
};

export function TypographySections({
  currentFont,
  currentSize,
  presetPx,
  padding,
  onSetFont,
  onSetSize,
  onSetPadding,
  sectionProps,
  onPreviewFont,
  onPreviewSize,
  onPreviewPadding,
  onPreviewEnd,
  displayFontsOffered = false,
}: {
  currentFont: string | null;
  // null = mixed / unset (no tile highlighted), e.g. a multi-run text selection.
  currentSize: TextSize | null;
  // The scale the selection's presets draw on (presetPxFor), for the slider's thumb and readout.
  presetPx: PresetPx;
  padding: Padding;
  onSetFont: (font: string | null) => void;
  onSetSize: (size: TextSize) => void;
  onSetPadding: (padding: Padding) => void;
  sectionProps: (id: string) => AccordionProps;
  // Optional hover-preview handlers (the element menus wire them).
  onPreviewFont?: (font: string | null) => void;
  onPreviewSize?: (size: TextSize) => void;
  onPreviewPadding?: (padding: Padding) => void;
  onPreviewEnd?: () => void;
  // A text on a logo page: the display library under the eleven (docs/specs/007-editor/logo-pages.md "Display faces").
  displayFontsOffered?: boolean;
}) {
  // Build the mouse-only hover handlers for a tile, or undefined when no
  // preview handler was supplied (so touch never leaves a preview stuck).
  const hover = <T,>(preview: ((v: T) => void) | undefined, value: T) =>
    preview
      ? {
          onPointerEnter: onMouseHover(() => preview(value)),
          onPointerLeave: onMouseHover(() => onPreviewEnd?.()),
        }
      : {};
  return (
    <>
      <MenuAccordionSection title="Font" icon={<FontGlyph />} {...sectionProps('font')}>
        <MenuTileGrid cols={2}>
          {FONTS.map((f) => (
            // No "Aa" swatch — the tile IS the font name rendered in its own
            // face, which is both a truer preview and more compact.
            <MenuTile
              key={f.id}
              active={currentFont === f.id}
              label={f.label}
              labelStyle={{ fontFamily: resolveFontStack(f.id) }}
              {...hover(onPreviewFont, f.id)}
              onClick={() => onSetFont(f.id)}
            />
          ))}
        </MenuTileGrid>
        {displayFontsOffered ? (
          <DisplayFontLibrary
            currentFont={currentFont}
            onSetFont={onSetFont}
            onPreviewFont={onPreviewFont}
            onPreviewEnd={onPreviewEnd}
          />
        ) : null}
      </MenuAccordionSection>
      <MenuAccordionSection title="Size" icon={<DotsIcon count={2} />} {...sectionProps('size')}>
        <TextSizeControl
          current={currentSize}
          presetPx={presetPx}
          onSet={onSetSize}
          onPreview={onPreviewSize}
          onPreviewEnd={onPreviewEnd}
        />
      </MenuAccordionSection>
      <MenuAccordionSection
        title="Padding"
        icon={padding === 'none' ? <NonePaddingIcon /> : <PaddingIcon size={padding} />}
        {...sectionProps('padding')}
      >
        <MenuTileGrid cols={2}>
          {TEXT_PADDING_OPTIONS.map((p) => (
            <MenuTile
              key={p.key}
              active={padding === p.key}
              label={p.label}
              icon={p.key === 'none' ? <NonePaddingIcon /> : <PaddingIcon size={p.key} />}
              {...hover(onPreviewPadding, p.key)}
              onClick={() => onSetPadding(p.key)}
            />
          ))}
        </MenuTileGrid>
      </MenuAccordionSection>
    </>
  );
}
