import type { ReactElement } from 'react';
import type { TemplateKind } from '@livehuddle/templates';
import { templatePreviewGroup17 } from './template-preview-17';
import { templatePreviewGroup23 } from './template-preview-23';
import { templatePreviewGroup24 } from './template-preview-24';
import { templatePreviewGroup26 } from './template-preview-26';
import { templatePreviewGroup27 } from './template-preview-27';
import { templatePreviewGroup29 } from './template-preview-29';
import { templatePreviewGroup30 } from './template-preview-30';
import { templatePreviewGroup31 } from './template-preview-31';
import { templatePreviewGroup32 } from './template-preview-32';
import { templatePreviewGroup33 } from './template-preview-33';

// Static SVG preview tiles, one branch per TemplateKind, rendered by the
// editor's template picker and the marketing site's template gallery
// (docs/specs/019-marketing/marketing-site.md). Pure-render presentational markup, no hooks. Each branch is
// independent of the rest: adding a new template kind means appending one
// switch case in a group file plus adding the kind to TEMPLATES in
// @livehuddle/templates; template-preview.test.ts fails until both exist.

// The per-kind SVGs are split across group files (each a switch returning null for kinds it doesn't own) to keep every
// file under the ~1000-line budget; we try each group in turn. Group 17 draws Blank Space, group 23 the first four
// Spaces, group 24 the six that followed, group 25 the first Campus Spaces, group 26 the five after them, group 27
// the Games Rooms, the Homes and the Music Hall, group 28 the Festival Field,
// group 29 the Interview Suite, the Client Lounge, the Classroom and the Hackathon Hall, group 30 the Art Gallery and
// the Wellness Studio, group 31 the Document Room, group 32 the seven Spaces the immersive pass added and
// group 33 the sites it rebuilt round water, rails and roads, both drawn from their builders' plans;
// the other groups left with their templates (docs/specs/007-editor/templates-by-mode.md "The catalogue").
export function TemplatePreview({ kind }: { kind: TemplateKind }): ReactElement | null {
  return (
    templatePreviewGroup17(kind) ??
    templatePreviewGroup23(kind) ??
    templatePreviewGroup24(kind) ??
    templatePreviewGroup26(kind) ??
    templatePreviewGroup27(kind) ??
    templatePreviewGroup29(kind) ??
    templatePreviewGroup30(kind) ??
    templatePreviewGroup31(kind) ??
    templatePreviewGroup32(kind) ??
    templatePreviewGroup33(kind)
  );
}
