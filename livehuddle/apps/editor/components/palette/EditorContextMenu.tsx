'use client';

// Right-click context menu for the editor, lifted out of
// editor-page.tsx. Renders one of two menus depending on what was
// clicked: a single-element menu (Size, the element's own section, an
// image's or a link card's content) or a whole-selection 'multi' menu.
// No Arrange, Rotation or Appearance (docs/specs/002-project-scope/
// not-in-livehuddle.md "Element looks, layers, opacity and rotation"). The canvas (empty-space)
// right-click opens the tab menu with its canvas sections folded in,
// rendered by the TabBar — not here. Duplicate lives in the selection
// toolbar (SelectionPopover), not here.
//
// Purely presentational: every action is a callback prop, and each
// item closes the menu after firing (the close-then-act pattern the
// inline version used). The page owns the open/closed state + the
// handlers; this component only decides which items to show.

import { ElementRowsDialog } from '@liveworkspace/workbench/components/dialogs/ElementRowsDialog';
import { elementSettingsHeroArt } from '@liveworkspace/ui/dialog-hero-art/element-settings';
import {
  elementKindLabel,
  isLocked,
  isRetiredElement,
  isSelfDrawingShape,
} from '@livehuddle/document';
import { ContextMenu } from '@liveworkspace/workbench/components/palette/ContextMenu';
import { SizeMenuIcon } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import {
  MenuAccordionSection,
  MenuCardSurface,
  MenuGroupSeparator,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { Button } from '@liveworkspace/ui';
import { LockIcon } from '@livehuddle/ui';
import { SizeSection } from '@liveworkspace/workbench/components/palette/SizeSection';

import type { EditorContextMenuProps } from './EditorContextMenu.types';
import { useContextMenuScaffold } from './useContextMenuScaffold';
import { ElementContentSections } from './ElementContentSections';
import { ElementDataSections } from './ElementDataSections';
import {
  hasElementSettings,
  hasOwnSection,
  showsContentGroup,
  showsSizeSection,
} from './element-settings';
import { MultiSelectionContextMenu } from './MultiSelectionContextMenu';
import { LockMenuRow, UnlockElementMenu } from './LockMenuRows';
import { useViewportHeight } from '@liveworkspace/workbench/hooks/ui/useViewportHeight';

// Cursor position + which menu to show. `element` carries the clicked
// element id; `canvas` is the empty-canvas right-click. Exported so
// the page can type its own context-menu state against it.
export type { EditorContextMenuState } from './EditorContextMenu.types';

export function EditorContextMenu(props: EditorContextMenuProps) {
  const { menu, elements, onClose } = props;
  const position = { x: menu.x, y: menu.y };
  // Grow UPWARD when the menu is opened in the bottom fifth of the
  // viewport, so the tall collapsible-category menu opens above the
  // cursor instead of running off-screen — matching the tab menu.
  const viewportHeight = useViewportHeight();
  const anchorBottom = menu.y > viewportHeight * 0.8;
  // The one-open-at-a-time accordion, shared with the multi-selection branch.
  const { sectionProps } = useContextMenuScaffold(
    menu.mode === 'element' && menu.tools ? 'closed' : 'auto',
  );

  if (menu.mode === 'multi') {
    return (
      <MultiSelectionContextMenu
        props={props}
        position={position}
        onClose={onClose}
        anchorBottom={anchorBottom}
      />
    );
  }

  if (menu.mode === 'element') {
    const target = elements.find((el) => el.id === menu.elementId);
    if (!target) return null;
    // A locked element's menu is its Unlock alone (docs/specs/008-canvas/element-locking.md): nothing else in the
    // element menu may touch it while it is locked.
    if (isLocked(target)) {
      return props.onUnlockElement ? (
        <UnlockElementMenu
          position={position}
          anchorBottom={anchorBottom}
          onUnlock={() => props.onUnlockElement?.(target.id)}
          onClose={onClose}
        />
      ) : null;
    }
    const isIcon = target.type === 'shape' && target.shape === 'icon';
    const hasImage = target.type === 'image' && target.imageId != null;
    const hasLink = target.link != null;
    // Regular shapes (not the dedicated icon glyph, not a self-drawing data
    // shape which carries its own data) can reset to their kind's aspect ratio. The diagram shapes they once morphed
    // between are retired (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine", part 5).
    // A retired element (docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements") keeps its stored look
    // and kind and has no settings or menu section of its own.
    const retired = isRetiredElement(target);
    const morphable =
      target.type === 'shape' &&
      !retired &&
      !isIcon &&
      // Every self-drawing kind carries its own data (progress / rail /
      // rating / charts / code block / checklist), so none of them morph.
      !isSelfDrawingShape(target.shape);
    // The menu: Size, then the element's own section; the settings dialog leads with its own section, then Size; both
    // end with the content group (Image / Link) behind a divider.
    // A Poster's Picture section is an Editor's (docs/specs/009-elements/poster.md).
    const showContentGroup = showsContentGroup(props, target);
    // Size only where the width and height are the person's to set (docs/specs/008-canvas/element-size.md "Scope"):
    // not a placed piece, which keeps its own footprint, nor a Screen, Poster or app board, whose Type sets its size.
    const showSize = showsSizeSection(target);
    const showOwn = !retired && hasOwnSection(props, target);
    const showLock = !!props.onLockSelection;
    // A menu with nothing in it does not open (docs/specs/002-project-scope/not-in-livehuddle.md "Format Painter and
    // Clear Styles").
    if (!showSize && !showOwn && !showContentGroup && !showLock) return null;
    // Its settings, from the toolbar's Settings button, a right-click or a long press: every section the element has
    // (its own settings, its size, its picture or link, Lock) in one dialog, a bottom sheet on a phone
    // (canvas-and-palette.md "An element's settings open in a dialog"; the owner, 2026-11-30).
    // It never opens empty: Lock alone is no setting, as the toolbar holds it too (element-settings.ts, the owner,
    // 2026-11-30: "Fish Tank has a modal with no options in it, this should never happen").
    if (menu.tools && !hasElementSettings(props, target)) return null;
    if (menu.tools) {
      return (
        <ElementRowsDialog
          art={elementSettingsHeroArt}
          title={elementKindLabel(target)}
          subtitle="Each change shows on the Space as you make it."
          backdrop="desktop-light"
          onClose={onClose}
          // Lock is always a button left of Done (the owner, 2026-11-30), never a row among the settings.
          footerStart={
            showLock ? (
              <Button
                variant="secondary"
                onClick={() => {
                  props.onLockSelection?.();
                  onClose();
                }}
              >
                <LockIcon size={14} />
                Lock
              </Button>
            ) : null
          }
        >
          <div data-context-menu="" className="-mx-2 -my-1 text-sm">
            <MenuCardSurface>
              {showOwn ? (
                <ElementDataSections
                  props={props}
                  target={target}
                  sectionProps={sectionProps}
                  surface="dialog"
                />
              ) : null}
              {showSize ? (
                <MenuAccordionSection
                  title="Size"
                  icon={<SizeMenuIcon />}
                  {...sectionProps('size')}
                >
                  <SizeSection
                    width={(target as { width: number }).width}
                    height={(target as { height: number }).height}
                    aspectLocked={!!(target as { aspectLocked?: boolean }).aspectLocked}
                    onSetSize={props.onSetSize}
                    onToggleAspectLock={props.onToggleAspectLock}
                    onResetAspectRatio={props.onResetAspectRatio}
                    showReset={morphable}
                  />
                </MenuAccordionSection>
              ) : null}
              {showContentGroup ? <MenuGroupSeparator /> : null}
              <ElementContentSections
                props={props}
                target={target}
                onClose={onClose}
                hasImage={hasImage}
                hasLink={hasLink}
                sectionProps={sectionProps}
              />
            </MenuCardSurface>
          </div>
        </ElementRowsDialog>
      );
    }
    return (
      <ContextMenu
        position={position}
        label="Element menu"
        onClose={onClose}
        flush
        anchorBottom={anchorBottom}
      >
        {/* Size — the exact box (docs/specs/008-canvas/element-size.md). Gathers the three controls that
            all answer "how big is this": the width / height boxes, the aspect
            lock (which lived in Layer) and the reset (which lived in Shape,
            so it only appeared for morphable kinds). */}
        {/* No Size where the piece keeps its own size or its Type sets it (hasFreeSize): the boxes would
            advertise a resize the drawing ignores, or repeat the Type section's sizes. */}
        {showSize ? (
          <MenuAccordionSection title="Size" icon={<SizeMenuIcon />} {...sectionProps('size')}>
            <SizeSection
              width={(target as { width: number }).width}
              height={(target as { height: number }).height}
              aspectLocked={!!(target as { aspectLocked?: boolean }).aspectLocked}
              onSetSize={props.onSetSize}
              onToggleAspectLock={props.onToggleAspectLock}
              onResetAspectRatio={() => {
                props.onResetAspectRatio();
                onClose();
              }}
              showReset={morphable}
            />
          </MenuAccordionSection>
        ) : null}
        {/* The element's own section (Desk, Room, Portal and the rest). */}
        {showOwn ? (
          <ElementDataSections props={props} target={target} sectionProps={sectionProps} />
        ) : null}
        {showContentGroup ? <MenuGroupSeparator /> : null}
        <ElementContentSections
          props={props}
          target={target}
          onClose={onClose}
          hasImage={hasImage}
          hasLink={hasLink}
          sectionProps={sectionProps}
        />
        {showLock ? (
          <LockMenuRow
            onLock={() => {
              props.onLockSelection?.();
              onClose();
            }}
          />
        ) : null}
      </ContextMenu>
    );
  }

  // The canvas right-click menu moved to the tab menu (TabBar) so it reuses
  // every tab handler with the canvas sections folded in; this component now
  // only renders the element + multi menus. `menu.mode === 'canvas'` never
  // reaches here (the page routes it to the TabBar), so fall through to null.
  return null;
}
