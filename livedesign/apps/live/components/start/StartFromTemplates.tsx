'use client';

// An empty tab's template start (docs/specs/007-editor/start-diagramming.md): Start Designing, a start panel
// (StartPanel). Recommended and its groups beside a grid of the templates, each its preview over its name and line; a
// search across them; the × starts from nothing. Choosing a template lands it on the tab at once. After each
// category's templates come its Community tiles (@liveworkspace/community-ui/start), the month's most liked posts
// in that category, badged Community; choosing one opens the person's own copy of it.
import { DeviceGlyph } from '@/components/canvas/wireframe/DeviceGlyph';
import { useEffect, useMemo, useState } from 'react';
import { lucideGlyph } from '@livedesign/ui';
import {
  lucideHeartPulse,
  lucideImage,
  lucideLightbulb,
  lucideMessageCircle,
  lucideMusic,
  lucidePackage,
  lucidePlane,
  lucideRocket,
  lucideShapes,
  lucideShoppingBag,
  lucideSquareDashed,
  lucideSquareKanban,
  lucideStar,
} from '@liveworkspace/icons/lucide';
import type { EditorMode } from '@livedesign/design';
import type { TemplateKind } from '@livedesign/templates';
import {
  communityStartCardsIn,
  communityStartCreditNote,
  communityStartHref,
  findCommunityStartPost,
  useCommunityStart,
  withCommunityStartMatches,
  type CommunityStartTileOptions,
} from '@liveworkspace/community-ui/start';
import { communityImagePath } from '@livedesign/api-schema';
import { API_BASE } from '@/lib/api-client';
import { track } from '@/lib/telemetry';
import { dismissEmptyCard } from '@liveworkspace/workbench/components/canvas/empty-card-dismissed';
import { useEmptyCardDismissed } from '@liveworkspace/workbench/components/canvas/useEmptyCardDismissed';
import type { HelpArticleKey } from '@/lib/help-articles';
import { StartPanel } from './StartPanel';
import { StartSaveSwitch } from './StartSaveSwitch';
import { templateCard } from './template-card';
import { setStartPanelOpen } from '@liveworkspace/workbench/components/start/start-panel-open';
import { startClosedKey } from './start-closed-key';
import { templateStartFor, type StartPageType } from './start-template-items';
import { START_PAGE_TYPES } from './start-page-types';
import { StartKindFilter } from '@liveworkspace/workbench/components/start/StartKindFilter';
import { useStartPalette } from '@/components/start/useStartPalette';
import { useConnectStart } from '@/components/connect/useConnectStart';

// A Community post's live card image: this app's api's, since the design is this app's.
const communityImage = (shareCode: string) => `${API_BASE}${communityImagePath(shareCode)}`;

const glyph = (icon: Parameters<typeof lucideGlyph>[0]) => lucideGlyph(icon, 16);

// Each rail group's glyph (start-template-items.ts OWN_GROUPS): Recommended, Blank Pages, then one per catalogue
// category (docs/specs/008-canvas/canvas-and-palette.md "Template categories").
const RAIL_ICONS: Readonly<Record<string, ReturnType<typeof lucideGlyph>>> = {
  recommended: glyph(lucideStar),
  'blank-pages': glyph(lucideSquareDashed),
  branding: glyph(lucideShapes),
  health: glyph(lucideHeartPulse),
  media: glyph(lucideMusic),
  onboarding: glyph(lucideRocket),
  photos: glyph(lucideImage),
  // A cube: a thing made in 3D.
  printing: glyph(lucidePackage),
  shopping: glyph(lucideShoppingBag),
  social: glyph(lucideMessageCircle),
  travel: glyph(lucidePlane),
  // A browser window, the device a website is for (docs/specs/007-editor/wireframe-pages.md).
  websites: WebsitesIcon,
  work: glyph(lucideSquareKanban),
};
const FALLBACK_ICON = glyph(lucideLightbulb);

function WebsitesIcon() {
  return <DeviceGlyph device="browser" size={16} />;
}

const COPY: Record<
  EditorMode,
  { title: string; line: string; noMatch: string; help: HelpArticleKey }
> = {
  pages: {
    title: 'Start Designing',
    line: 'Pick something to make, or close this to start from a blank page.',
    noMatch: 'page templates',
    help: 'templates',
  },
};

export function StartFromTemplates({
  mode,
  tabId,
  onTemplate,
  leave = (href) => window.location.assign(href),
}: {
  mode: EditorMode;
  tabId: string;
  onTemplate: (kind: TemplateKind) => void;
  // Leaving for a Community tile's copy (a full navigation; tests watch it instead).
  leave?: (href: string) => void;
}) {
  // The tab's own colours (start-palette.ts).
  const palette = useStartPalette();
  // Connect File at the rail's foot, where connecting can work (useConnectStart).
  const connect = useConnectStart();
  // How the Community's tiles draw here: this app's card image, the credit in the panel's muted ink.
  const tiles: CommunityStartTileOptions = {
    imageUrl: communityImage,
    note: communityStartCreditNote(palette.muted),
  };
  // The page type the start shows (start-diagramming.md "Page type"): All Pages each time it opens.
  const [pageType, setPageType] = useState<StartPageType>('all');
  // The Community's tiles show only under All Pages: a post's page type is not known to the start.
  const withCommunity = pageType === 'all';
  const start = templateStartFor(mode, pageType);
  const copy = COPY[mode];
  const categories = useMemo(
    () =>
      start.groups.map((g) => ({
        id: g.id,
        name: g.name,
        line: g.line,
        icon: RAIL_ICONS[g.id] ?? FALLBACK_ICON,
      })),
    [start],
  );
  // The × starts from nothing: the panel stays closed on this tab, for this person (empty-card-dismissed.ts), until the
  // palette tray's Show Templates brings it back (StartAgainTray).
  const closedKey = startClosedKey(tabId, mode);
  const closed = useEmptyCardDismissed(closedKey);
  // The Community's tiles: one read the first time a start shows this session, none while it is closed.
  const community = useCommunityStart(
    {
      app: 'livedesign.app',
      communityApi: process.env.NEXT_PUBLIC_COMMUNITY_API,
      apiBase: API_BASE,
    },
    !closed,
  );
  const rail = useMemo(() => start.groups.map((g) => g.id), [start]);
  // On screen: the tours hold their offer until it goes (start-panel-open.ts).
  useEffect(() => {
    if (closed) return;
    setStartPanelOpen(true);
    return () => setStartPanelOpen(false);
  }, [closed]);
  if (closed) return null;
  const close = () => {
    dismissEmptyCard(closedKey);
  };
  return (
    <StartPanel
      titleId={`start-${mode}-title`}
      title={copy.title}
      line={copy.line}
      searchLabel="Find a template"
      noMatchNoun={copy.noMatch}
      helpArticle={copy.help}
      palette={palette}
      categories={categories}
      // Leading the rail, where livediagram's start has its mode switch: the page type.
      lead={
        <StartKindFilter
          label="Page type"
          options={START_PAGE_TYPES}
          value={pageType}
          onChange={setPageType}
        />
      }
      initialCategory="recommended"
      cardsIn={(id) => [
        ...(start.groups.find((g) => g.id === id)?.kinds ?? []).map(templateCard),
        ...(withCommunity ? communityStartCardsIn(community, id, tiles) : []),
      ]}
      // The rail counts templates: the Community's tiles arriving never change it.
      countIn={(id) => start.groups.find((g) => g.id === id)?.kinds.length ?? 0}
      search={(query) => {
        const own = start
          .search(query)
          .map((g) => ({ category: g.group, cards: g.kinds.map(templateCard) }));
        return withCommunity ? withCommunityStartMatches(own, community, query, rail, tiles) : own;
      }}
      onChoose={(kind) => {
        const post = findCommunityStartPost(community, kind);
        if (post) {
          // Your own copy, through the post's community link, as the gallery's Make a Copy (and counted as one).
          track('Community', 'Copied', 'StartWith');
          leave(communityStartHref(post));
          return;
        }
        onTemplate(kind as TemplateKind);
      }}
      onClose={close}
      // Where the new item lives, and a switch to move it while it is empty (save-locations.md "On the start screen").
      footer={(palette) => <StartSaveSwitch palette={palette} />}
      connect={connect}
    />
  );
}
