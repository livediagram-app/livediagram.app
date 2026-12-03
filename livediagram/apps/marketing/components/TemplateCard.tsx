import { TemplatePreview } from '@livediagram/template-previews';
import { EDITOR_MODE_ICONS } from '@livediagram/ui';
import type { GalleryTemplate } from '@/lib/template-gallery';
import { BAND_CARD, BAND_CONTROL_HOVER } from '@liveworkspace/marketing-site/lib/band-classes';
import { createLabelPrefix } from '@/lib/create-label';

// One template as a card: the editor picker's own preview (@livediagram/template-previews), so a template looks
// the same here as it does in the app, then its mode's glyph beside its title, then its description. Shared by the
// landing gallery, where it opens the template's page (docs/specs/019-marketing/marketing-site.md "Template pages")
// or creates a blank, and each category page's "Start from a template" band, where it creates the template
// straight away (/new?template=<kind>, docs/specs/007-editor/new-document-route.md). `href` says which.
export function TemplateCard({ template, href }: { template: GalleryTemplate; href: string }) {
  const ModeIcon = EDITOR_MODE_ICONS[template.mode];
  // A link that creates is named "Create a <title>" (WCAG 2.5.3: the visible title is part of the name); one that
  // opens the template's page is named by its title.
  const creates = href.startsWith('/new');
  return (
    <a
      href={href}
      className={`preview-motion-host group flex h-full flex-col p-3 ${BAND_CARD} ${BAND_CONTROL_HOVER}`}
    >
      {/* The picker's preview, drawn for a light tile and re-lit onto the dark canvas colour in dark
          by the editor's own rule (preview-art-tile), scaled up from its fixed picker size. */}
      <span className="preview-art-tile preview-motion flex h-24 items-center justify-center rounded-xl bg-slate-50 [&>svg]:h-16 [&>svg]:w-auto">
        <TemplatePreview kind={template.kind} />
      </span>
      <span className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
        {/* The mode the template opens in, as the editor's cards show it (the link's own name
            already says what it makes). */}
        <ModeIcon size={14} aria-hidden className="shrink-0 text-slate-500 dark:text-slate-400" />
        {/* The link's name is its own text, "Create a Blank Diagram" and the description, so its
            visible title is part of it (WCAG 2.5.3). */}
        {creates ? <span className="sr-only">{createLabelPrefix(template.title)}</span> : null}
        {template.title}
      </span>
      <span className="mt-1 block text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {template.description}
      </span>
    </a>
  );
}
