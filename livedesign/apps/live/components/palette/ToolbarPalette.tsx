'use client';

import { onPaletteCategoryRequest } from '@/lib/palette-category-request';
import { openedPaletteCategory } from '@liveworkspace/workbench/components/palette/IconsCategoryTab';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { onToolbarSearchRequest } from '@liveworkspace/workbench/lib/toolbar-search-request';
import { ChevronDownIcon, EllipsisIcon, HoverCard } from '@livedesign/ui';
import { track } from '@/lib/telemetry';
import { SnapWidth } from '@liveworkspace/workbench/components/primitives/SnapWidth';
import { PaletteTintProvider } from './palette-controls';
import { PaletteGroupProvider } from '@liveworkspace/workbench/components/palette/palette-group-state';
import {
  PaletteDropdown,
  TOOLBAR_TRIGGER_TONE,
} from '@liveworkspace/workbench/components/palette/PaletteDropdown';
import { CATEGORY_BANDS } from './palette-category-bands';
import { desktopStripTileLimit, phoneStripTileLimit, stripTilesFor } from './toolbar-strip-tiles';
import { useStripTileLimit } from './useStripTileLimit';
import { useViewportWidth } from '@liveworkspace/workbench/hooks/ui/useViewportWidth';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { toSurfacePx, uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import {
  RAIL_LEAVE_MS,
  ToolbarStripRail,
} from '@liveworkspace/workbench/components/palette/ToolbarStripRail';
import { usePaletteCatalogue } from './usePaletteCatalogue';
import { paletteLandingCategory } from './palette-layouts';
import {
  StripPopover,
  useStripPopover,
} from '@liveworkspace/workbench/components/palette/ToolbarStripPopover';
import { catalogueStripGroups } from './catalogue-strip-groups';
import { StripOpenerPanel } from './StripOpenerPanel';
import {
  Divider,
  groupItems,
  StripOpenedBody,
  tileItems,
  useStripOpeners,
} from './strip-rail-items';
import {
  TOOLBAR_LIBRARY_SELECTOR,
  ToolbarLibraryButton,
} from '@liveworkspace/workbench/components/palette/ToolbarLibraryButton';
import { TOOLBAR_SEARCH_SELECTOR, ToolbarSearchButton, ToolbarSearchPanel } from './ToolbarSearch';
import { BrowseMemoryContext, useBrowseMemory } from './PaletteCategoryBrowser';
import { CATEGORY_BAR_MODES } from './category-flyout-groups';
import { setPalettePopoverOpen } from '@liveworkspace/workbench/lib/palette-popover-open';
import { useBarFold } from '@liveworkspace/workbench/components/palette/useBarFold';
import { useBarLabels } from '@liveworkspace/workbench/components/palette/useBarLabels';
import {
  crowdedPaddingRight,
  useStripCrowding,
} from '@liveworkspace/workbench/components/palette/useStripCrowded';
import { barCategoriesFor } from './bar-categories';
import { CategoryBarButtons, CategoryBarFlyout, useCategoryBar } from './CategoryBar';
import { usePaletteKindMotion } from '@liveworkspace/workbench/components/palette/usePaletteKindMotion';
import { usePaletteKind } from '@/lib/palette-kind';
import { CARD_CLASS, CardWidth, StripRow } from './ToolbarStripRow';
import type { ToolbarPaletteProps } from './toolbar-palette-props';

// The Toolbar layout's Palette (docs/specs/007-editor/toolbar-layout.md): one horizontal strip pinned to the
// top centre of the canvas, the way Excalidraw's tool bar works. Selection
// mode on the left, then the category picker, then that category's first
// tiles, and a More popover holding the category's full Palette body for
// everything that doesn't fit; Search, at the far right, finds any element.
//
// The tiles, handlers and category bodies come from
// usePaletteCatalogue, so this file is only layout.

export function ToolbarPalette(props: ToolbarPaletteProps) {
  const { canvasTool, themeTint, pendingDraw, leading, besideWidth } = props;
  const photoInPlace = !!props.photoTools?.inPlaceOfCategories;
  // The phone's row: the strip at the left gutter, beside the menu card when there is one.
  const phoneRow = leading !== undefined;
  const hidden = props.hidden;
  const participant = !!props.participant;
  // The strip's two popovers (ToolbarStripPopover): only the popover and its own button count as
  // inside, so pressing anything else on the strip closes it.
  const rootRef = useRef<HTMLDivElement>(null);
  const more = useStripPopover(rootRef, '[data-toolbar-more], [data-toolbar-more-button]');
  const search = useStripPopover(rootRef, TOOLBAR_SEARCH_SELECTOR);
  // The Library, icon only beside Search, not a category (liveworkspace/docs/specs/006-media/libraries.md).
  const library = useStripPopover(rootRef, TOOLBAR_LIBRARY_SELECTOR);
  // The category bar and its flyout (CategoryBar).
  // The selection mode's menu, held here so a category opening closes it (useCategoryBar's onOpen).
  const [selectionModeOpen, setSelectionModeOpen] = useState(false);
  // A category opening closes the strip's other popovers (docs/specs/007-editor/toolbar-layout.md "One popover at a
  // time"), as moving between categories swaps one flyout for the next.
  const bar = useCategoryBar(rootRef, {
    onOpen: () => {
      search.setOpen(false);
      library.setOpen(false);
      setSelectionModeOpen(false);
    },
  });
  // Icons, Stickers and Tech reopen on the group they were left on, for the page load (BrowseMemory).
  const browseMemory = useBrowseMemory();
  const moreOpen = more.open;
  // The template start steps aside while a popover hangs from the strip (palette-popover-open).
  const popoverOpen = bar.popover.open || more.open || search.open || library.open;
  useEffect(() => {
    setPalettePopoverOpen(popoverOpen);
    return () => setPalettePopoverOpen(false);
  }, [popoverOpen]);
  const setMoreOpen = more.setOpen;
  // The palette's kind: the tab's (lib/palette-kind.ts), right on the first paint.
  const paletteKind = usePaletteKind(props.tabPages);
  const {
    tabs: catalogueTabs,
    tileActions,
    canvasToolOptions,
    onCanvasToolChange,
    editorMode,
  } = usePaletteCatalogue({
    ...props,
    paletteKind,
    // A tile used from the More or Search popover closes it, so the canvas is clear to draw on.
    onTileUsed: () => {
      more.setOpen(false);
      search.setOpen(false);
      library.setOpen(false);
      bar.popover.setOpen(false);
    },
  });
  // The Library leaves the categories for its own button beside Search.
  const libraryTab = catalogueTabs.find((t) => t.id === 'library');
  const tabs = useMemo(() => catalogueTabs.filter((t) => t.id !== 'library'), [catalogueTabs]);
  const toggleLibrary = (button: HTMLElement) => {
    if (library.open) return library.setOpen(false);
    search.setOpen(false);
    bar.popover.setOpen(false);
    library.openFrom(button);
  };
  // The landing rule (palette-layouts): the mode's Popular. A Participant lands on Participate.
  // Diagram shows its categories on the strip, each opening a flyout of its tiles, rather than one category's tiles
  // (docs/specs/007-editor/toolbar-layout.md "The category bar"). Not for a Participant, whose palette is one
  // category.
  const categoryBar = CATEGORY_BAR_MODES.has(editorMode) && !participant;
  // A change of kind cascades its categories in (usePaletteKindMotion).
  usePaletteKindMotion(editorMode === 'pages' ? paletteKind : editorMode, rootRef);
  const defaultId = participant ? 'participate' : paletteLandingCategory(editorMode);
  const [categoryId, setCategoryId] = useState(defaultId);
  // Another surface asking for a category (a board's + asks for Widgets).
  useEffect(
    () =>
      onPaletteCategoryRequest((asked) => {
        // Stickers is the Icons category's Stickers side now (IconsCategoryTab).
        const id = openedPaletteCategory(asked);
        if (tabs.some((t) => t.id === id)) setCategoryId(id);
      }),
    [tabs],
  );
  // The bar has no Popular: with every category one press away, a pick from across them adds nothing.
  // The bar's categories (bar-categories): no Popular, one-word names.
  const barCategories = useMemo(() => barCategoriesFor(tabs), [tabs]);
  // A category this mode does not offer (one picked in another mode) shows the mode's landing.
  const category =
    tabs.find((t) => t.id === categoryId) ?? tabs.find((t) => t.id === defaultId) ?? tabs[0];

  // The strip holds as many tiles as the window fits, up to twelve; the rest
  // of the category is behind More.
  const isMobile = useIsMobileViewport();
  const viewportWidth = useViewportWidth();
  // UI scale (docs/specs/007-editor/ui-scale.md): the strip zooms at its root,
  // so a scaled tile takes more of the window.
  const scale = useUiScale('toolbar');
  // The category bar names its categories where the window has room for every name; glyphs alone otherwise.
  // Measured from the strip itself (useStripTileLimit); the estimate only
  // covers the first paint.
  const cardRef = useRef<HTMLDivElement>(null);
  // The category bar names its categories while the strip has room for the names (useBarLabels); on a phone,
  // where the bar swipes sideways, always (owner, 2026-11-09: "on mobile, show the labels on the palette categories, its okay, we can scroll"; livehuddle
  // has since 2026-11-07).
  // A photo page's tool categories in their place name themselves the same way (PhotoToolCategories).
  const fittedLabels = useBarLabels(cardRef, {
    enabled: (categoryBar || photoInPlace) && !isMobile,
    categoriesKey: photoInPlace
      ? (props.photoTools?.id ?? 'photo-tools')
      : barCategories.map((c) => c.label).join('|'),
    scale,
  });
  const leadingRef = useRef<HTMLDivElement>(null);
  // Still too wide once the names are gone (a narrow window beside the docked Contents): the bar shows its first
  // categories and folds the rest behind More (useBarFold, docs/specs/007-editor/toolbar-layout.md "The strip's
  // room").
  const barShown = useBarFold(cardRef, {
    enabled: categoryBar && !isMobile && !fittedLabels,
    categoriesKey: barCategories.map((c) => c.id).join('|'),
    scale,
  });
  // Experiment (no header bar): centred in the gap between the menu box (or the Contents sidebar it heads) and the
  // corner card, as livediagram's is.
  const { clear, clearRight } = useStripCrowding(cardRef, leading == null);
  const between = leading == null;
  const stripLimit = useStripTileLimit(cardRef, {
    leadingRef,
    isMobile,
    scale,
    fallback: isMobile
      ? phoneStripTileLimit(viewportWidth)
      : desktopStripTileLimit(viewportWidth / scale),
  });
  // On a phone the strip holds the WHOLE category and swipes sideways
  // (docs/specs/007-editor/toolbar-layout.md "On a phone"); the fitted count
  // still decides whether More is needed for what is out of view.
  const swipe = phoneRow;
  // The Library's button (libraries.md). On a phone it ends the category row and swipes with it, rather than taking
  // room beside Search for good.
  const libraryButton =
    libraryTab && props.photoTools?.library !== false ? (
      <ToolbarLibraryButton
        open={library.open}
        onToggle={toggleLibrary}
        icon={libraryTab.icon}
        description={libraryTab.description}
      />
    ) : null;
  const libraryInBar = swipe && categoryBar && !photoInPlace;
  const tileLimit = swipe ? Infinity : stripLimit;
  const categoryTiles = category?.tiles;
  const fitted = stripTilesFor(category?.id ?? defaultId, {
    hasImage: tileActions.hasImage,
    limit: stripLimit,
    // The category's tiles in this mode's layout (palette-layouts).
    tiles: categoryTiles,
  });
  const { tiles, dividersAfter } = swipe
    ? stripTilesFor(category?.id ?? defaultId, {
        hasImage: tileActions.hasImage,
        limit: tileLimit,
        tiles: categoryTiles,
      })
    : fitted;
  const { hasMore } = fitted;
  // Icons, Stickers and Technology show their groups instead of tiles, each opening a popover of its entries
  // (docs/specs/007-editor/toolbar-layout.md "More"); a desktop strip shows as many as fit, More the rest.
  const allGroups = category ? catalogueStripGroups(category.id) : null;
  const groups = allGroups && !swipe ? allGroups.slice(0, Math.floor(stripLimit)) : allGroups;
  // What the More popover shows: its own body, or what a group tile or an opener opened (strip-rail-items).
  const openers = useStripOpeners(more);
  const { moreShown, openMore } = openers;
  // The category an opener or group opened, and, for a whole category of tiles (an opener's), its card panel.
  const openedTab = openers.opened
    ? tabs.find((t) => t.id === openers.opened!.category)
    : undefined;
  // A tile's presets (docs/specs/009-elements/card.md "Card presets") show in the same panel as an opener's category.
  const openedVariants = openers.opened?.variants;
  const openedPanel = openedVariants
    ? {
        label: openers.opened!.label,
        description: openedVariants.description,
        tiles: openedVariants.tiles,
      }
    : openers.opened && !openers.opened.group && openedTab?.tiles
      ? openedTab
      : null;
  // On a phone no category keeps More: the swipe reaches every category's tiles or groups.
  const showMore = !swipe && hasMore;

  // The category being switched AWAY from, while its tiles animate out
  // (ToolbarStripRail). Rebuilt from data rather than kept as stale nodes, and
  // cleared once the exit has played.
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const leaveTimer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    },
    [],
  );
  // The category picker: the strip swaps to the new tiles (animated) and any
  // open More popover closes, since it was showing the old category.
  const switchCategory = (id: string) => {
    if (id === categoryId) return;
    setLeavingId(categoryId);
    setCategoryId(id);
    setMoreOpen(false);
    if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => setLeavingId(null), RAIL_LEAVE_MS);
    track('UI', 'Changed', 'ToolbarCategory');
  };
  // A catalogue leaves as the groups it showed.
  const leavingGroups = leavingId ? catalogueStripGroups(leavingId) : null;
  const leaving = leavingId
    ? stripTilesFor(leavingId, {
        hasImage: tileActions.hasImage,
        limit: tileLimit,
        tiles: tabs.find((t) => t.id === leavingId)?.tiles,
      })
    : null;

  // Opening the Search starts a new choice: a tile armed to place (its "Click to drop" banner) is let go first.
  const beforeSearch = () => {
    if (pendingDraw) tileActions.cancelDraw?.();
  };
  // S asks for the Search (lib/toolbar-search-request): answered only while it is on show, so the
  // key keeps its Select meaning with the chrome away.
  const searchButtonRef = useRef<HTMLDivElement>(null);
  const openSearchFromKey = useEffectEvent(() => {
    const button = searchButtonRef.current?.querySelector<HTMLElement>(
      '[data-toolbar-search-button]',
    );
    if (!button || search.open) return;
    more.setOpen(false);
    bar.popover.setOpen(false);
    beforeSearch();
    track('UI', 'Opened', 'ToolbarSearch');
    search.openFrom(button);
  });
  useEffect(() => {
    if (participant || hidden) return;
    return onToolbarSearchRequest(() => openSearchFromKey());
  }, [participant, hidden]);
  const toggleSearch = (button: HTMLElement) => {
    if (search.open) return search.setOpen(false);
    beforeSearch();
    track('UI', 'Opened', 'ToolbarSearch');
    search.openFrom(button);
  };
  const moreButton = (
    <button
      type="button"
      data-toolbar-more-button=""
      aria-label={`More ${category?.label ?? ''}`.trim()}
      aria-expanded={moreShown}
      onClick={(e) => {
        if (moreShown) setMoreOpen(false);
        else openMore(e.currentTarget);
      }}
      className={`flex h-9 items-center gap-1 rounded-md px-2 transition ${
        moreShown
          ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100'
          : TOOLBAR_TRIGGER_TONE
      }`}
    >
      {/* An ellipsis rather than the word: the hover card and aria-label name
          it, and a glyph sits with the icon tiles instead of reading as a
          stray label among them. */}
      <EllipsisIcon />
      <ChevronDownIcon className={`transition-transform ${moreShown ? 'rotate-180' : ''}`} />
    </button>
  );

  return (
    <div
      ref={rootRef}
      data-toolbar-palette=""
      data-region="palette"
      // Experiment (no header bar): centred between the menu box and the corner card (STRIP_BETWEEN).
      data-strip-between={between ? '' : undefined}
      // The strip is the Palette in this layout, so the panel-opacity
      // preference (docs/specs/007-editor/user-preferences.md) fades it and its More popover
      // like every other panel; hovering either restores it.
      data-panel-translucent=""
      // `hidden` (zen, the welcome flow) hides rather than unmounts, so the
      // chosen category survives the chrome going away and back.
      //
      // Centred by flexbox across the full width, not `left-1/2
      // -translate-x-1/2`: a translate of half an odd width leaves the whole
      // strip on a half pixel, and every icon in it soft. The row itself lets
      // clicks through; the card and the popover take them.
      // Zoomed at the root, which still spans the canvas, so the card stays
      // centred; `top` is restated so the strip keeps its 12px from the top.
      style={{
        ...(scale === 1 ? {} : { ...uiScaleStyle(scale), top: toSurfacePx(12, scale) }),
        alignItems: 'center',
        ...(between
          ? {
              paddingLeft: toSurfacePx(Math.max(clear, besideWidth ?? 0, 12), scale),
              paddingRight: crowdedPaddingRight(clearRight, scale),
            }
          : besideWidth
            ? { paddingLeft: toSurfacePx(besideWidth, scale) }
            : {}),
      }}
      // While one of its popovers is open (a category's flyout, More, Search) the strip rises to the popover layer,
      // so what hangs from it sits over everything on the canvas, an element's toolbar and menus included.
      className={`pointer-events-none absolute inset-x-0 top-3 ${
        popoverOpen ? 'z-[var(--z-popover)]' : 'z-[var(--z-toolbar)]'
      } flex-col [&>*]:pointer-events-auto ${hidden ? 'hidden' : 'flex'}`}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <BrowseMemoryContext.Provider value={browseMemory}>
        <PaletteGroupProvider>
          <PaletteTintProvider tint={themeTint}>
            {/* Whole-pixel wide where centred (see CardWidth). */}
            <StripRow leading={leading} leadingRef={leadingRef}>
              <CardWidth swipe={swipe}>
                {/* The tour's Palette anchor (docs/specs/007-editor/pages-tour.md) is the card, not the
              full-width row around it, so the ring frames the strip. */}
                <div
                  ref={cardRef}
                  data-tour-id="palette"
                  // Chrome, not canvas: a paste, a drop or a drag ghost over the strip treats it like
                  // any panel (@liveworkspace/workbench/lib/canvas-pointer.ts, PaletteDragGhost, usePaletteDrop).
                  data-floating-panel=""
                  // Slides across with the rest of the chrome when a split moves the editor
                  // (docs/specs/007-editor/split-view.md).
                  data-split-chrome=""
                  // Beside the menu card only the rail gives way (and scrolls): the
                  // selection mode, the category picker and More keep their size.
                  className={
                    swipe
                      ? `${CARD_CLASS} min-w-0 [&>:not([data-strip-rail])]:shrink-0`
                      : CARD_CLASS
                  }
                >
                  {
                    <>
                      {/* A model tab's 3D view covers the board: the pointer is the view's, so it has no selection
                          mode (docs/specs/032-model/model-pages.md "One model a tab"). */}
                      {props.photoTools?.id === 'model-tools' ? null : (
                        <PaletteDropdown
                          ariaLabel="Selection mode"
                          open={selectionModeOpen}
                          onOpenChange={setSelectionModeOpen}
                          dataTourId="canvas-tool"
                          hoverCardTitle="Selection Mode"
                          hoverCardDescription="Choose how the pointer acts on the canvas."
                          value={canvasTool}
                          variant="toolbar"
                          iconOnly
                          autoHeight
                          grid
                          menuClassName=""
                          groupLabels={{ 0: 'Edit', 1: 'Present', 2: 'Preview' }}
                          onChange={onCanvasToolChange}
                          options={canvasToolOptions}
                        />
                      )}
                      {photoInPlace ? (
                        // Glyphs alone while the strip has no room for the names (useBarLabels).
                        <span
                          className="contents"
                          data-strip-glyphs={fittedLabels ? undefined : ''}
                        >
                          {props.photoTools!.node}
                        </span>
                      ) : categoryBar ? (
                        <CategoryBarButtons
                          bar={bar}
                          categories={barCategories}
                          labels={fittedLabels || swipe}
                          shown={swipe ? null : barShown}
                          scrollable={swipe}
                          trailing={libraryInBar ? libraryButton : null}
                        />
                      ) : (
                        <>
                          {/* The category picker sits between the selection mode and the
                  tiles it chooses, so it reads as a label for them (docs/specs/007-editor/toolbar-layout.md).
                  Its width follows its label's text, which is fractional:
                  snapped, so the tiles after it stay on whole pixels. */}
                          <SnapWidth>
                            <PaletteDropdown
                              ariaLabel="Palette category"
                              dataTourId="palette-category"
                              value={category?.id ?? defaultId}
                              variant="toolbar"
                              // A phone shows the category's icon alone, so the
                              // strip has room for more tiles.
                              iconOnly={isMobile}
                              autoHeight
                              grid
                              menuClassName=""
                              groupLabels={CATEGORY_BANDS}
                              onChange={switchCategory}
                              options={tabs.map((tab) => ({
                                id: tab.id,
                                label: tab.label,
                                icon: tab.icon,
                                group: tab.group,
                                fullWidth: tab.fullWidth,
                              }))}
                            />
                          </SnapWidth>
                        </>
                      )}
                      {/* The bar ends on its last category: no divider before the Library and Search, whose colour sets them apart. */}
                      {categoryBar || photoInPlace ? null : <Divider />}
                    </>
                  }
                  {categoryBar || photoInPlace ? null : (
                    <>
                      <ToolbarStripRail
                        scrollable={swipe}
                        railKey={category?.id ?? defaultId}
                        items={
                          groups && category
                            ? groupItems(category.id, groups, openers)
                            : tileItems(
                                tiles,
                                dividersAfter,
                                tileActions,
                                pendingDraw ?? null,
                                openers,
                              )
                        }
                        leavingItems={
                          leavingId && leavingGroups
                            ? groupItems(leavingId, leavingGroups)
                            : leaving
                              ? tileItems(leaving.tiles, leaving.dividersAfter, tileActions, null)
                              : null
                        }
                      />
                      {/* Outside the rail so it rides the rail's width change rather
              than popping out and back in with the tiles. Only there when
              the category has more than the strip shows. Never on a phone (showMore). */}
                      {showMore ? (
                        <>
                          <Divider />
                          {/* Switched off while open rather than left out, so the button is not remounted as
                              More opens: Escape hands focus back to it (ToolbarStripPopover). */}
                          <HoverCard
                            disabled={moreShown}
                            title={`More ${category?.label ?? ''}`.trim()}
                            description={category?.description ?? 'Everything in this category.'}
                          >
                            {moreButton}
                          </HoverCard>
                        </>
                      ) : null}
                    </>
                  )}
                  {props.photoTools && !photoInPlace ? (
                    <>
                      <Divider />
                      {props.photoTools.node}
                    </>
                  ) : null}
                  {/* Search, last: any element type, this mode's and the others' (docs/specs/007-editor/toolbar-layout.md
                  "Search: every element type"). */}
                  {participant ? null : (
                    <>
                      {libraryInBar ? null : libraryButton}
                      <div ref={searchButtonRef} className="flex">
                        <ToolbarSearchButton
                          open={search.open}
                          onToggle={toggleSearch}
                          label={photoInPlace ? props.photoTools?.searchLabel : undefined}
                        />
                      </div>
                    </>
                  )}
                </div>
              </CardWidth>
            </StripRow>
            {categoryBar ? (
              <CategoryBarFlyout
                bar={bar}
                categories={barCategories}
                actions={tileActions}
                pendingDraw={pendingDraw ?? null}
                isMobile={isMobile}
                scale={scale}
              />
            ) : null}
            {moreOpen && category && !categoryBar ? (
              // The category's full Palette body (usePaletteCatalogue), or what a group tile or an opener opened.
              <StripPopover
                right={more.right}
                isMobile={isMobile}
                scale={scale}
                // A category opener's panel names itself; a group's popover is the group; More's is the category.
                label={openedPanel ? undefined : (openers.opened?.label ?? category.label)}
                dataAttr="data-toolbar-more"
              >
                {openedPanel ? (
                  <StripOpenerPanel
                    label={openedPanel.label}
                    description={openedPanel.description}
                    tiles={openedPanel.tiles ?? []}
                    actions={tileActions}
                    pendingDraw={pendingDraw ?? null}
                  />
                ) : (
                  <StripOpenedBody
                    opened={openers.opened}
                    content={(openers.opened ? openedTab : category)?.content}
                  />
                )}
              </StripPopover>
            ) : null}
            {search.open && !participant ? (
              <StripPopover
                right={search.right}
                isMobile={isMobile}
                scale={scale}
                label={(photoInPlace && props.photoTools?.searchLabel) || 'Search Elements'}
                dataAttr="data-toolbar-search"
              >
                {photoInPlace && props.photoTools?.search ? (
                  props.photoTools.search(() => search.setOpen(false))
                ) : (
                  <ToolbarSearchPanel
                    mode={editorMode}
                    actions={tileActions}
                    pendingDraw={pendingDraw}
                    tabElements={props.tabElements ?? []}
                  />
                )}
              </StripPopover>
            ) : null}
            {library.open && libraryTab ? (
              <StripPopover
                right={library.right}
                isMobile={isMobile}
                scale={scale}
                label="Library"
                dataAttr="data-toolbar-library"
              >
                <div className="px-2 py-2.5">{libraryTab.content}</div>
              </StripPopover>
            ) : null}
          </PaletteTintProvider>
        </PaletteGroupProvider>
      </BrowseMemoryContext.Provider>
    </div>
  );
}
