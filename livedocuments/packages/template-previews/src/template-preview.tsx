import type { ReactElement } from 'react';
import type { TemplateKind } from '@livedocuments/templates';
import { templatePreviewGroup2 } from './template-preview-2';
import { templatePreviewGroup3 } from './template-preview-3';
import { templatePreviewGroup5 } from './template-preview-5';
import { templatePreviewGroup12 } from './template-preview-12';
import { templatePreviewGroup13 } from './template-preview-13';
import { templatePreviewGroup20 } from './template-preview-20';
import { templatePreviewGroup21 } from './template-preview-21';
import { templatePreviewGroup25 } from './template-preview-25';
import { templatePreviewGroup26 } from './template-preview-26';
import { templatePreviewGroup27 } from './template-preview-27';
import { templatePreviewGroup28 } from './template-preview-28';
import { templatePreviewGroup29 } from './template-preview-29';

// Static SVG preview tiles, one branch per TemplateKind, rendered by the
// editor's template picker and the marketing site's template gallery
// (docs/specs/019-marketing/marketing-site.md). Pure-render presentational markup, no hooks. Each branch is
// independent of the rest: adding a new template kind means appending one
// switch case in a group file plus adding the kind to TEMPLATES in
// @livedocuments/templates; template-preview.test.ts fails until both exist.

// The per-kind SVGs are split across the template-preview-<n>.tsx groups (each a
// switch returning null for kinds it doesn't own) to keep every file under the
// ~1000-line budget; we try each group in turn.
export function TemplatePreview({ kind }: { kind: TemplateKind }): ReactElement | null {
  return (
    templatePreviewGroup2(kind) ??
    templatePreviewGroup3(kind) ??
    templatePreviewGroup5(kind) ??
    templatePreviewGroup12(kind) ??
    templatePreviewGroup13(kind) ??
    templatePreviewGroup20(kind) ??
    templatePreviewGroup21(kind) ??
    templatePreviewGroup25(kind) ??
    templatePreviewGroup26(kind) ??
    templatePreviewGroup27(kind) ??
    templatePreviewGroup28(kind) ??
    templatePreviewGroup29(kind)
  );
}
