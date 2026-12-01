// The name a template gives the tab it fills, from a start, /new and the index's template door alike
// (liveworkspace/docs/specs/004-index/kits.md "The apps' door"): the template's title, whatever the tab was called
// before. A blank template gives none, so the tab keeps its name.
import { isBlankTemplate } from './template-modes';
import { TEMPLATES, type TemplateKind } from './templates';

export function templateTitleTabName(kind: TemplateKind): string | null {
  if (isBlankTemplate(kind)) return null;
  return TEMPLATES.find((t) => t.kind === kind)?.title ?? null;
}
