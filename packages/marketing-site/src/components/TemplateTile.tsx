import { BAND_CARD, BAND_CONTROL_HOVER } from '../lib/band-classes';
import { templatePath, templatePreviewPath, type TemplatePage } from '../lib/template-pages';

// One template as a tile linking to its page (each product's docs/specs/019-marketing/marketing-site.md "Template
// pages"), on the hub and under a page's Related templates: its picture, its name and its one line. The picture is the
// static file the product writes at build time (/templates/<kind>/preview.svg), loaded lazily, so a page of tiles
// does not carry every drawing in its HTML. It is the gallery's own light-canvas art, re-lit in dark by the plate it
// sits on (preview-art-tile), as a gallery card's is. Decorative: the tile's name is its words.
export function TemplateTile({ page }: { page: Pick<TemplatePage, 'kind' | 'title' | 'line'> }) {
  return (
    <a
      href={templatePath(page.kind)}
      className={`group flex h-full flex-col p-3 ${BAND_CARD} ${BAND_CONTROL_HOVER}`}
    >
      <span className="preview-art-tile flex aspect-[8/5] items-center justify-center overflow-hidden rounded-xl bg-slate-50 p-2.5 sm:p-5">
        <img
          src={templatePreviewPath(page.kind)}
          alt=""
          width={160}
          height={100}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-[1.04] motion-reduce:transition-none"
        />
      </span>
      <span className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
        {page.title}
      </span>
      <span className="mt-1 block text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        {page.line}
      </span>
    </a>
  );
}
