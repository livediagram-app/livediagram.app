'use client';

// livedocuments' Tab Style profile (docs/specs/011-theme/canvas-and-theme-dialog.md "One dialog, this editor's
// profile"; liveworkspace/docs/specs/011-workbench/tab-style.md "The profile"): the parts only this editor knows (its
// looks, themes, finishes, patterns, Text Size control, Show Me and help) and what each surface shows. Every surface
// has the New Page Background panel in the Canvas panel's place and previews on a page of its kind; an article or a
// card shows what reaches its writing (Colours and New Page Background), with a door to its own Style. The popover
// hangs from the page Style that opened it (lib/tab-style-opener.ts), and new text's size runs over a text's range.
// Imported only by CanvasThemeDialog, so it loads with the dialog.

import { textPxRangeFor, type BackgroundPattern } from '@livedocuments/document';
import {
  tabStyleCopy,
  type TabStyleProfile,
  type TabStyleSurfaceChanges,
  type TabStyleTextSizeProps,
} from '@liveworkspace/workbench/components/dialogs/tab-style/tab-style-profile';
import { seasonalLooksFor } from '@liveworkspace/workbench/lib/seasonal-looks';
import {
  FINISH_LABELS,
  FinishSwatch,
} from '@liveworkspace/workbench/components/palette/FinishSection';
import { patternLabel } from '@/components/palette/palette-patterns';
import { TextSizeControl } from '@liveworkspace/workbench/components/palette/TextSizeControl';
import { ThemeBrowser } from '@/components/palette/ThemeBrowser';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { ThemeSwatch } from '@/components/primitives/ThemeSwatch';
import * as tour from '@/components/tour/TabStyleTour';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { rollMashup } from '@/lib/look-mashup';
import { lookPreviewSvg, lookPreviewTab } from '@/lib/look-preview';
import { TAB_LOOKS, activeLookId, lookMatches, type TabLook } from '@/lib/tab-looks';
import { getTheme } from '@/lib/themes';
import { tabStyleOpener } from '@/lib/tab-style-opener';
import { TabStylePreview } from './TabStylePreview';
import { ArticleStyleRow } from './ArticleStyleRow';
import { NewPageBackgroundPanel } from './NewPageBackgroundPanel';
import { PageDesignPanel } from './page-design/PageDesignPanel';

// New text's size, so a text's range: a document's 24 to 72 px.
const TEXT_RANGE = textPxRangeFor('text');
function NewTextSize(props: TabStyleTextSizeProps) {
  return <TextSizeControl {...props} range={TEXT_RANGE} />;
}

function useViewerAppearance() {
  return useAppearance().appearance;
}

// The writing of an article or a card: its own Style sets its text, so only the colours and the pages' background
// reach it from here (docs/specs/011-theme/canvas-and-theme-dialog.md "Articles").
const written = (what: string): TabStyleSurfaceChanges<TabLook, BackgroundPattern> => ({
  // No New Page Background (2026-11-25): a new page takes the page before's background, and Design dresses them all.
  panels: ['theme'],
  hiddenControls: ['defaultTextSize', 'animationSpeed', 'patternScale', 'patternColor'],
  // An article's Style row; a card has none here (owner, 2026-11-25), its Style sits by the page's cog.
  renderHomeExtra: what === 'a card' ? undefined : () => <ArticleStyleRow />,
  copy: {
    viewLines: {
      looks: 'The colours and page background. Its text has its own Style.',
      theme: `The colours ${what === 'a card' ? 'the card' : 'the article'}’s accents and the tab’s elements draw in.`,
      canvas: 'The background new pages start on, and the colour around the pages.',
    },
  },
});

export const TAB_STYLE_PROFILE: TabStyleProfile<TabLook, BackgroundPattern> = {
  looks: {
    all: TAB_LOOKS,
    seasonalFor: seasonalLooksFor,
    matches: lookMatches,
    activeId: activeLookId,
    preview: (look) => ({
      markup: lookPreviewSvg(look),
      paper: lookPreviewTab(look).backgroundColor,
    }),
    rollMashup,
  },
  themeSummary: (themeId) => {
    const theme = getTheme(themeId);
    return { label: theme.label, swatch: <ThemeSwatch theme={theme} heightClass="h-5" /> };
  },
  ThemeBrowser,
  finishLabels: FINISH_LABELS,
  FinishSwatch,
  patternLabel,
  TextSizeControl: NewTextSize,
  useAppearance: useViewerAppearance,
  renderHelp: (article) => <HelpArticleLink size="md" article={article} />,
  frame: { kind: 'modal', tour, opener: tabStyleOpener },
  base: {
    // The home is Page Design (page-design/PageDesignPanel.tsx, owner 2026-11-25): its layers, then a row for each of
    // these panels (Colours, Text, Finish), in place of the looks and Fine-tune. Page Design is no panel of its own.
    panels: ['theme', 'font', 'finish'],
    renderHome: (home) => <PageDesignPanel home={home} />,
    homeHelp: <HelpArticleLink size="md" article="choosingAPageDesign" />,
    hiddenControls: [],
    renderCanvasPanel: (canvas) => <NewPageBackgroundPanel canvas={canvas} />,
    renderPreview: (kind, p) => (
      <TabStylePreview
        finish={p.finish}
        canvasBackground={p.canvasBackground}
        themeId={p.themeId}
        font={p.font}
        textSize={kind === 'text' ? p.textSize : undefined}
        label={
          kind === 'finish'
            ? `A sample page drawn in the ${p.finishLabel} finish`
            : `A sample page lettered in ${p.fontLabel}`
        }
      />
    ),
    copy: tabStyleCopy({
      viewLines: {
        looks: 'How your pages look: their design, background, colours, text and finish.',
        canvas: 'The background new pages start on, and the canvas around the pages.',
        design:
          'The background and the art drawn over it, behind every page. A page can have its own.',
      },
      panelTitles: { canvas: 'New Page Background' },
    }),
  },
  surfaces: { article: written('an article'), flashcard: written('a card') },
};
