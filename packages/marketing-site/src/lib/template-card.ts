import { createElement, type ComponentType } from 'react';
import { cardSubtitle, type SocialCardOptions } from '@liveworkspace/ui/social-card';
import {
  resolveCssVars,
  standaloneSvg,
  svgAspect,
  svgDataUri,
  type PreviewColours,
  type TemplatePage,
} from './template-pages';
import { svgMarkup } from './svg-markup';

// A template's picture and social card (each product's docs/specs/019-marketing/marketing-site.md "Template pages"),
// for its app/templates/[kind]/preview.svg route and its opengraph-image: the product's own preview written out as a
// file, and the product's card with that picture beside the template's name.

/** The product's preview of one template as a standalone SVG file, its theme colours (`colours`) written in. */
export const templatePreviewSvg = (
  Preview: ComponentType<{ kind: string }>,
  kind: string,
  colours?: PreviewColours,
): string => resolveCssVars(standaloneSvg(svgMarkup(createElement(Preview, { kind }))), colours);

/** A template page's social card: its category, its name and its line, its picture beside them. */
export function templateCardOptions(
  page: TemplatePage,
  Preview: ComponentType<{ kind: string }>,
  colours?: PreviewColours,
): SocialCardOptions {
  const svg = templatePreviewSvg(Preview, page.kind, colours);
  const category = page.categories[0]?.label;
  return {
    kicker: category ? `${category} template` : 'Template',
    title: page.title,
    subtitle: cardSubtitle(page.line) || undefined,
    art: { src: svgDataUri(svg), aspect: svgAspect(svg) },
  };
}
