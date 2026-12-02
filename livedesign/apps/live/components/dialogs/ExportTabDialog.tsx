import { useCallback, useId, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  exportTabDialogFrame,
  useExportPreviewImages,
} from '@liveworkspace/workbench/components/dialogs/export-tab-dialog';
import { FormatIcon } from './export-format-icons';
import { TextExportPanel } from '@liveworkspace/workbench/components/dialogs/TextExportPanel';
import { ImageExportPanel } from './ImageExportPanel';
import { LogoKitPanel } from './LogoKitPanel';
import { type LaidOutPage, type Tab, tabToJsonText, tabWindowNames } from '@livedesign/design';
import {
  downloadBlob,
  exportTabAsPng,
  exportTabAsSvg,
  loadTabImages,
  renderTabToSvg,
} from '@/lib/export-tab';
import { exportTabAsPdf } from '@/lib/export-tab-pdf';
import {
  DEFAULT_PAGE_SCOPE,
  exportPages,
  pageFileLabel,
  tabExportBaseName,
  type PageScope,
} from '@/lib/export-pages';
import { ExportPagePicker } from './ExportPagePicker';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';
import { track } from '@/lib/telemetry';
import { modelUi } from '@/lib/model-editor/model-ui';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';

// A photo page's formats (PNG, JPEG, WebP, PSD) and their encoders load only once Photo is picked.
const PhotoExportPanel = dynamic(
  () => import('@/components/photo/PhotoExportPanel').then((m) => m.PhotoExportPanel),
  { ssr: false },
);

// Telemetry (docs/specs/017-telemetry/telemetry.md): map the internal format key to the public label
// the dashboard shows. 'file' is the portable .json export.
const EXPORT_LABEL: Record<Format, string> = {
  file: 'JSON',
  png: 'PNG',
  svg: 'SVG',
  pdf: 'PDF',
  'logo-kit': 'LogoKit',
  // The Photo card's own telemetry names each file it writes (PhotoExportPanel).
  photo: 'Photo',
  // The 3D Print card opens the model's own dialog, which counts its file (Model3mf, ModelStl).
  model: 'Model',
};

// A text format taken (downloaded or copied) counts as the design's export.
function trackTextExport(format: TextFormat): void {
  track('Document', 'Exported', EXPORT_LABEL[format]);
}

// A Pages tab's pages exported (docs/specs/007-editor/pages-mode.md "Telemetry"): one
// page, or all of them.
const PAGE_EXPORT_LABEL: Record<ImageFormat, string> = {
  png: 'PagesPNG',
  svg: 'PagesSVG',
  pdf: 'PagesPDF',
};
const PAGES_EXPORT_LABEL: Record<ImageFormat, string> = {
  png: 'PagesPNGPages',
  svg: 'PagesSVGPages',
  pdf: 'PagesPDFPages',
};

// The formats Pages mode exports to (docs/specs/007-editor/pages-mode.md "Export"):
// its pages, and the tab itself as JSON. Diagram-tool formats are not offered.
const PAGES_FORMATS: readonly Format[] = ['pdf', 'png', 'svg', 'file'];
// The page formats' card copy in Pages mode, which speaks of pages rather than the tab.
const PAGES_CARD_COPY: Partial<Record<Format, string>> = {
  pdf: 'Every page in one PDF, or a single page, ready to print or share.',
  png: 'A high-resolution image of a page, or a .zip with one per page.',
  svg: 'A scalable vector image of a page, or a .zip with one per page.',
};

type ExportTabDialogProps = {
  tab: Tab;
  designName: string;
  onClose: () => void;
  // 'tab' (default) exports the whole active tab; 'selection' exports a
  // derived tab whose `elements` are just the multi-selection. The caller
  // does the element filtering and hands us the already-scoped `tab`; this
  // flag only drives the copy, filename suffix, and telemetry so the dialog
  // stays a dumb renderer over whatever Tab it's given.
  scope?: 'tab' | 'selection';
  // Owner / design / share context for fetching image bytes so PNG / SVG /
  // PDF embed image + avatar elements (the bitmaps live behind an
  // authenticated endpoint). Absent (e.g. no design id) → images export as
  // their placeholder, same as before.
  imageContext?: { ownerId: string; designId: string; shareCode: string | null };
  // Pages mode's pages (docs/specs/007-editor/pages-mode.md "Export"): PDF, PNG and
  // SVG export all pages or one chosen page, each exactly its sheet. Absent elsewhere.
  pages?: LaidOutPage[];
  // The design's tabs, for the name a stored tab window's frame shows (docs/specs/009-elements/tab-window.md).
  designTabs?: readonly Tab[];
};

const NO_DESIGN_TABS: readonly Tab[] = [];

// The format keys ('file' is the livedesign .json): 'logo-kit' is a logo page's kit
// (docs/specs/007-editor/logo-pages.md "Export"), while the tab has one; 'photo' a photo page's
// files (docs/specs/031-photo/photo-pages.md "Exports and other views"), while the tab has one.
export type Format = 'pdf' | 'png' | 'svg' | 'file' | 'logo-kit' | 'photo' | 'model';

// The two text formats each open a view/edit/copy panel; the three image
// formats each open an options-and-download panel (docs/specs/010-palette/style-presets.md / 73).
type TextFormat = 'file';
type ImageFormat = 'png' | 'svg' | 'pdf';
const isTextFormat = (f: Format): f is TextFormat => f === 'file';

// The image preview's load: the icon catalogues, then the image and avatar bitmaps when there is a context.
const loadPreviewImages = async (tab: Tab, imageContext: ExportTabDialogProps['imageContext']) => {
  await ensureIconCatalogs();
  return imageContext ? await loadTabImages(tab, imageContext) : undefined;
};

// Grid card copy, in display order: text formats first, then image formats.
const CARDS: { kind: Format; title: string; description: string }[] = [
  {
    kind: 'file',
    title: 'JSON',
    description: 'A livedesign file. Copy it or save a .json to import back with full fidelity.',
  },
  {
    kind: 'png',
    title: 'PNG',
    description: 'A high-resolution image of this tab, for slides or screenshots.',
  },
  {
    kind: 'svg',
    title: 'SVG',
    description: 'A scalable vector image, crisp at any size and editable in design tools.',
  },
  {
    kind: 'pdf',
    title: 'PDF',
    description: 'A single-page PDF of this tab, ready to print or share.',
  },
  {
    kind: 'logo-kit',
    title: 'Logo Kit',
    description: 'An SVG, PNGs from 16 to 1024 px and a favicon.ico, in one .zip.',
  },
  {
    kind: 'photo',
    title: 'Photo',
    description: 'A photo page as PNG, JPEG, WebP or PSD, or each layer as a file.',
  },
  {
    kind: 'model',
    title: '3D Print',
    description: 'A 3D model page as a 3MF for Bambu Studio and other slicers, or an STL.',
  },
];

// Per-text-format panel config: the blurb, the download button label + file
// extension + mime, and how to serialise the tab to the editable text.
const TEXT_PANELS: Record<
  TextFormat,
  {
    blurb: string;
    downloadLabel: string;
    ext: string;
    mime: string;
    getText: (tab: Tab) => string;
  }
> = {
  file: {
    blurb:
      "This tab as a livedesign JSON export. Edit it here to copy a variant; your edits don't change the tab.",
    downloadLabel: 'Download .json',
    ext: 'livedesign-tab.json',
    mime: 'application/json',
    getText: (tab) => tabToJsonText(tab),
  },
};

// Welcome-style overlay: export options as a card grid. Text formats (JSON /
// Markdown) open an editable view/copy panel; image formats
// (PNG / SVG / PDF) open an options-and-download panel with the
// background-pattern toggle. The main grid stays clean — no format-specific
// options bleed onto it.
export function ExportTabDialog({
  tab,
  designName,
  onClose,
  scope = 'tab',
  imageContext,
  pages,
  designTabs,
}: ExportTabDialogProps) {
  const titleId = useId();
  // null = the format grid; otherwise the picked format's sub-panel.
  const [active, setActive] = useState<Format | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The page One page exports (and every preview shows), by its place in the row.
  const [pageIndex, setPageIndex] = useState(0);
  const page = pages?.[Math.min(pageIndex, pages.length - 1)];
  // All pages or One page, per format: each starts where DEFAULT_PAGE_SCOPE puts it.
  const [scopes, setScopes] = useState<Partial<Record<ImageFormat, PageScope>>>({});
  const scopeOf = (format: ImageFormat) => scopes[format] ?? DEFAULT_PAGE_SCOPE[format];
  // The Logo Kit card shows while the tab has a logo page (docs/specs/007-editor/logo-pages.md).
  const hasLogoPage = !!pages?.some((p) => p.kind === 'logo');
  // The Photo card shows while the tab has a photo page (docs/specs/031-photo/photo-pages.md).
  const hasPhotoPage = !!pages?.some((p) => p.kind === 'photo');
  // The 3D Print card while it has a model page (docs/specs/032-model/model-pages.md "Exports").
  const hasModelPage = !!pages?.some((p) => p.kind === 'model');
  const cards = pages
    ? [
        ...PAGES_FORMATS,
        ...(hasLogoPage ? (['logo-kit'] as const) : []),
        ...(hasPhotoPage ? (['photo'] as const) : []),
        ...(hasModelPage ? (['model'] as const) : []),
      ].map((kind) => {
        const card = CARDS.find((c) => c.kind === kind)!;
        return { ...card, description: PAGES_CARD_COPY[kind] ?? card.description };
      })
    : // A selection has no pages, so no logo or photo page: never the Logo Kit nor the Photo card.
      CARDS.filter((c) => c.kind !== 'logo-kit' && c.kind !== 'photo' && c.kind !== 'model');

  const isSelection = scope === 'selection';
  const baseName = tabExportBaseName(designName, tab.name, isSelection);

  // Image / avatar bitmaps + icon catalogues for the image-format preview, loaded once an image format is picked
  // and reused by the export (export-tab-dialog.tsx).
  const { previewImages, previewReady } = useExportPreviewImages({
    active,
    tab,
    imageContext,
    isTextFormat,
    load: loadPreviewImages,
  });

  // The open text format's text, built once per format and tab change rather than on every render.
  // The panel reads it only as its starting text.
  const activeText = useMemo(
    () => (active && isTextFormat(active) ? TEXT_PANELS[active].getText(tab) : ''),
    [active, tab],
  );

  // A page's PNG and SVG leave a logo page's plain paper see-through (exportPages), so their
  // preview does too, over a checkerboard; a PDF page always has its paper.
  const seeThrough = !!page && (active === 'png' || active === 'svg');
  // Build the preview SVG for the current options — the same SVG the .svg
  // export produces, which PNG / PDF rasterise, so it faithfully previews all
  // three. Stable across renders so the panel can memoise on the toggles.
  // A stored tab window draws as its frame named for its tab, as on the canvas (docs/specs/009-elements/tab-window.md).
  const windowOpts = useMemo(
    () => ({ resolveTabWindow: tabWindowNames(designTabs ?? NO_DESIGN_TABS) }),
    [designTabs],
  );
  const renderPreview = useCallback(
    (opts: { pattern: boolean; hiddenLayers: boolean }) =>
      renderTabToSvg(tab, {
        ...opts,
        images: previewImages,
        page,
        ...(seeThrough ? { transparentPaper: true } : {}),
        ...windowOpts,
      }),
    [tab, previewImages, page, seeThrough, windowOpts],
  );

  // Render + download an image format with the chosen options (docs/specs/010-palette/style-presets.md).
  const runImageExport = async (
    format: ImageFormat,
    opts: { pattern: boolean; hiddenLayers: boolean },
  ) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      // Reuse the images already loaded for the preview when they're ready;
      // otherwise load them now (icon glyphs come from the async catalogues).
      await ensureIconCatalogs();
      const images = previewReady
        ? previewImages
        : imageContext
          ? await loadTabImages(tab, imageContext)
          : undefined;
      const renderOpts = { ...opts, images, page, ...windowOpts };
      if (pages && page) {
        const pageScope = scopeOf(format);
        const { blob, ext } = await exportPages({
          tab,
          pages,
          page,
          scope: pageScope,
          format,
          opts: renderOpts,
        });
        const name =
          pageScope === 'all' ? baseName : `${baseName} - ${pageFileLabel(page, pages.length)}`;
        downloadBlob(blob, `${name}.${ext}`);
        track(
          'Document',
          'Exported',
          pageScope === 'all' ? PAGES_EXPORT_LABEL[format] : PAGE_EXPORT_LABEL[format],
        );
        onClose();
        return;
      }
      if (format === 'png') {
        downloadBlob(await exportTabAsPng(tab, renderOpts), `${baseName}.png`);
      } else if (format === 'svg') {
        downloadBlob(await exportTabAsSvg(tab, renderOpts), `${baseName}.svg`);
      } else {
        downloadBlob(await exportTabAsPdf(tab, renderOpts), `${baseName}.pdf`);
      }
      track('Document', 'Exported', EXPORT_LABEL[format]);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.');
      setBusy(false);
    }
  };

  const activeCard = active ? CARDS.find((c) => c.kind === active) : null;
  const subtitle = activeCard
    ? active === 'logo-kit'
      ? 'Download a logo page as an SVG, PNGs and a favicon.'
      : isTextFormat(active!)
        ? `Copy this tab as ${activeCard.title}, or download a file.`
        : `Set the image options for ${activeCard.title}, then download.`
    : isSelection
      ? 'Pick a format to export the selected elements.'
      : pages
        ? 'Pick a format to export the pages.'
        : 'Pick a format to export the current tab.';

  return exportTabDialogFrame({
    isSelection,
    titleId,
    subtitle,
    help: <HelpArticleLink article="exportingDiagrams" size="md" />,
    onClose,
    panel:
      active && isTextFormat(active) ? (
        <TextExportPanel
          formatTitle={CARDS.find((c) => c.kind === active)?.title ?? ''}
          initialText={activeText}
          blurb={TEXT_PANELS[active].blurb}
          downloadLabel={TEXT_PANELS[active].downloadLabel}
          onDownload={(text) => {
            const cfg = TEXT_PANELS[active];
            downloadBlob(new Blob([text], { type: cfg.mime }), `${baseName}.${cfg.ext}`);
            trackTextExport(active);
          }}
          onCopied={() => trackTextExport(active)}
          onBack={() => setActive(null)}
        />
      ) : active === 'logo-kit' && pages ? (
        <LogoKitPanel
          tab={tab}
          pages={pages}
          designName={designName}
          images={previewImages}
          imagesReady={previewReady}
          imageContext={imageContext}
          onDone={onClose}
          onBack={() => setActive(null)}
        />
      ) : active === 'photo' && pages ? (
        <PhotoExportPanel
          tab={tab}
          pages={pages}
          designName={designName}
          imageContext={imageContext}
          onDone={onClose}
          onBack={() => setActive(null)}
        />
      ) : active ? (
        <ImageExportPanel
          pagePicker={
            pages && page ? (
              <ExportPagePicker
                pages={pages}
                page={page}
                scope={scopeOf(active as ImageFormat)}
                format={active as ImageFormat}
                onScope={(next) => setScopes((s) => ({ ...s, [active as ImageFormat]: next }))}
                onPick={setPageIndex}
              />
            ) : undefined
          }
          label={activeCard!.title}
          // A page: no canvas to tilt or pattern.
          pageExport={!!pages}
          busy={busy}
          error={error}
          checkerboard={seeThrough && page?.kind === 'logo'}
          renderPreview={renderPreview}
          previewReady={previewReady}
          onExport={(opts) => void runImageExport(active as ImageFormat, opts)}
          onBack={() => {
            setError(null);
            setActive(null);
          }}
        />
      ) : null,
    cards,
    onPick: (kind) => {
      // 3D Print is the model page's own Export for 3D Printing dialog, in this one's place.
      if (kind === 'model') {
        onClose();
        modelUi.openDialog('export');
        return;
      }
      setError(null);
      setActive(kind);
    },
    FormatIcon,
  });
}
