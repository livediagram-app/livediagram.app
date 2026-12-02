// The tab-level settings a template ships with (templateCanvasOverrides): its backdrop, layers, mode, pages and
// writing. Its own module, apart from the template catalogue in templates.ts: these read the template builders (a
// template's pages are built here), and the editor reads the catalogue (a template's title) on every load, which
// drew every builder into its first load while the two shared a module.
import type { BackgroundPattern, Tab } from '@livedesign/design';
import { blankPageTemplateOverrides } from './blank-page-templates';
import { modelTemplateOverrides } from './model-templates';
import { templateLayers } from './template-layers';
import { templateEditorMode } from './template-modes';
import { templatePages } from './template-pages';
import type { TemplateKind } from './templates';

// The templates whose surround stays plain: the pages are the paper. Blank Tab keeps the theme's pattern round its
// page.
const THEME_PATTERN: ReadonlySet<TemplateKind> = new Set<TemplateKind>(['blank']);
const PAGES_SURROUND: BackgroundPattern = 'blank';

// Tab-level overrides a specific template ships with, applied on top of whatever theme is selected: its surround,
// its layers (docs/specs/006-design/layers.md "Layered templates", matching the `layerId`s its builder pre-stamps),
// the mode it opens in, and its pages and writing, so every application path (the picker, /new, the MCP)
// lands them in one commit.
export function templateCanvasOverrides(kind: TemplateKind): Partial<Tab> {
  const overrides: Partial<Tab> = { opensIn: templateEditorMode(kind) };
  if (!THEME_PATTERN.has(kind)) overrides.backgroundPattern = PAGES_SURROUND;
  const layers = templateLayers(kind);
  if (layers) overrides.layers = layers;
  // A blank of a page kind opens on its one page, its kind already chosen (blank-page-templates.ts).
  const blankPage = blankPageTemplateOverrides(kind);
  if (blankPage) Object.assign(overrides, blankPage);
  // A 3D Printing template opens on its one model page, its model built (model-templates.ts).
  const model = modelTemplateOverrides(kind);
  if (model) Object.assign(overrides, model);
  // The templates on pages (canvas-and-palette.md "Templates on pages"); their builders place every element on them.
  const pages = templatePages(kind);
  if (pages) overrides.pages = pages;
  return overrides;
}
