// @liveworkspace/ui: the design system every liveworkspace app shares (docs/structure.md, step 3). Each
// product's own `@<product>/ui` re-exports all of it beside what is that product's alone (its brand, site
// facts, header, the pieces bound to its api-schema), so an app imports either. A piece that needs a product's
// facts takes them as props or a store (SiteFooter, ShareRail, SiteSwitcher, ExplorerLink, ProductNavLinks,
// the Appearance store and toggle, the browser repair), and each product binds it under the same name. Nothing here knows a product: colour
// comes from the host's Tailwind theme (the `brand-*` ramp), and a spec path in a comment
// (`docs/specs/...`) is each product's own, which share their layout. Tailwind skips node_modules, so an
// app that renders these scans `packages/ui/src` with an `@source` line.
//
// Named exports only, `sideEffects: false`: an app bundles what it uses. The build loaders' kit and the
// relative-time wording also have subpaths (`./build-animation-kit`, `./relative-time`).
export {
  Button,
  ButtonContent,
  buttonClassName,
  type ButtonProps,
  type ButtonVariant,
  type ButtonSize,
} from './Button';
export {
  FIELD_INVALID,
  TextArea,
  TextInput,
  type TextAreaProps,
  type TextInputProps,
} from './TextInput';
export {
  CODE_DIGITS,
  CodeDigits,
  EMPTY_CODE,
  type CodeDigitsHandle,
  type CodeDigitsProps,
} from './CodeDigits';
export {
  DATE_YEAR_MIN,
  DateInput,
  dateCommit,
  isWholeDay,
  openDatePicker,
  type DateCommit,
  type DateInputProps,
} from './DateInput';
export { CountBadge } from './CountBadge';
export { EmptyState, EmptyStateArt } from './EmptyState';
export { LoadingSweep } from './LoadingSweep';
export { SkeletonRows } from './SkeletonRows';
export { JsonLd } from './JsonLd';
export { Portal } from './Portal';
export { SheetHandle, SHEET_HANDLE_PX } from './SheetHandle';
export { Tooltip, type TooltipProps } from './Tooltip';
export { HoverCard, type HoverCardProps } from './HoverCard';
export { PublicLinkPopover } from './PublicLinkPopover';
export { VideoDialog } from './VideoDialog';
export { ToolFooter, ToolFooterButton } from './ToolFooter';
// The "this app or All Apps" switch the Explorer and the Community page share (AppScopeToggle.tsx).
export { AppScopeToggle, type AppScope, type AppScopeOption } from './AppScopeToggle';
// A pane header's small pressed-state switch, which AppScopeToggle and the Image Gallery's All / Unused draw.
export { SegmentedToggle, type SegmentedOption } from './SegmentedToggle';
export { PANEL_INK, RoleSwitch, type RoleOption } from './RoleSwitch';
export { Spinner } from './Spinner';
export { placeHint, type HintLayout, type HintPlacement } from './hint/place-hint';
export { HINT_CARD_SURFACE } from './hint/hint-constants';
export { isHoverPointer } from './hint/input-modality';
export { isTouchTap } from './touch-tap';
export { Dialog, type DialogProps } from './dialog/Dialog';
export { DialogHeader } from './dialog/DialogHeader';
// The one way back out of a drill-in, and the one breadcrumb (BackBar.tsx).
export { BackBar, BackChevron } from './BackBar';
export { DialogFooter } from './dialog/DialogFooter';
export { ConfirmDialog, type ConfirmDialogProps } from './dialog/ConfirmDialog';
export { ConfirmPopover, splitConfirmMessage } from './ConfirmPopover';
export { usePopoverLayer, openPopoverCount } from './popover-stack';
export {
  ResponsivePopover,
  placeResponsivePopover,
  type ResponsivePopoverProps,
} from './ResponsivePopover';
export * from './menu';
export * from './optical';
export {
  POPOVER_VIEWPORT_MARGIN,
  OVERLAY_MAX_WIDTH,
  clampIntoRange,
  keepOnScreen,
  overlayMaxWidth,
  shiftIntoRange,
  type OnScreenShift,
  type ScreenEdges,
} from './popover';
export { useKeepOnScreen, onScreenTranslate, type KeepOnScreenOptions } from './useKeepOnScreen';
export { RAIL_CLEAR_PADDING } from './share-rail-clearance';
export { safeInset, atLeastInset, safeInlinePadding } from './safe-area';
export {
  ACTIVE_SEGMENT,
  SEGMENT_TRACK,
  SEGMENT_REST,
  SOLID_BRAND_DARK,
  SOLID_BRAND_DARK_CONTROL,
} from './brand-classes';
export {
  formatRelativeTime,
  formatRelativeTimeCompact,
  formatRelativeTimeShort,
  relativeSince,
} from './relative-time';
export * from './random-uuid-boot';
export { useMediaQuery, PREFERS_REDUCED_MOTION } from './useMediaQuery';
export { prefersReducedMotion } from './motion-preference';
export { useCopiedFlash } from './useCopiedFlash';
export { useClickOutside } from './useClickOutside';
export { useNearViewport } from './useNearViewport';
export { useEscape } from './useEscape';
export { usePageRestore } from './usePageRestore';
export { isComposingKey } from './composing-key';
export { trapTab, useFocusTrap, type FocusTrapInitial } from './useFocusTrap';
export {
  useSheetDrag,
  sheetRelease,
  SHEET_DISMISS_PX,
  SHEET_SNAP_PX,
  SHEET_FULL_HEIGHT,
  SHEET_EXIT_MIN_MS,
  SHEET_EXIT_MAX_MS,
  SHEET_EXIT_FADE_MS,
  sheetExitMs,
  type SheetDrag,
} from './useSheetDrag';
export { useVisualViewportBand } from './useVisualViewportBand';
export { useBackCloses } from './useBackCloses';
// The base every app's chrome icons are drawn on (icons/Glyph.tsx): the square, stroke-currentColor Glyph, the
// catalogue primitives as SVG children, and lucideGlyph for a vendored Lucide glyph at its default size.
export { Glyph, type IconProps } from './icons/Glyph';
export { lucideGlyph } from './icons/lucide-glyph';
export { Prims } from './icons/Prims';
// The breadcrumb trail every marketing site and help centre draws, and the BreadcrumbList JSON-LD that
// describes it.
export { BreadcrumbTrail, type BreadcrumbItem } from './Breadcrumb';
export { breadcrumbJsonLd, type BreadcrumbCrumb } from './breadcrumb-json-ld';
// The chrome icons (icons/chrome.ts): edit actions, navigation, status, badges, the drawing kinds' and modes'
// marks, the editor's bottom chrome and the Community heart.
export * from './icons/chrome';
export { Select, type SelectProps, type SelectVariant, type SelectSize } from './Select';
export { DialogCloseButton } from './dialog/DialogCloseButton';
export { useDialogDismiss, type DialogDismiss } from './dialog/dialog-dismiss';
export {
  closeDialogSlot,
  holdDialogSlot,
  leaveToolsWithDialog,
  openDialogSlot,
  resetDialogSlot,
  setDialogSlotNode,
  useDialogInline,
  useDialogSlot,
  type ClaimedDialog,
  type DialogSlot,
} from './dialog/dialog-slot';
export { CompactEmptyState, NoMatches, noMatchHint, noMatchTitle } from './CompactEmptyState';
export { PageNotFound } from './PageNotFound';
export { SnapCarousel } from './SnapCarousel';
export { BuildWithAiLink } from './BuildWithAiLink';
export * from './appearance';
export * from './browser-repair';
// The public sites' chrome, drawn from the facts a product hands in.
export { SiteSwitcher } from './SiteSwitcher';
export { ShareRail } from './ShareRail';
export { SITE_FOOTER_LINK, SiteFooter, type SiteFooterProps } from './SiteFooter';
export { STATUS_PAGE_URL } from './status-page';
export { ProductNavLinks, type ProductNavKey } from './ProductNav';
export { ExplorerLink } from './ExplorerLink';
// The iOS-style switch, and the start screen's "Sync <Kind> to Server" row built on it (save-switch/).
export { Switch, SwitchChip, SwitchRow, type SwitchSize } from './Switch';
// An editor settings popover's on/off row (a label, a hint, the compact switch), built on SwitchRow.
export { SettingsToggleRow } from './SettingsToggleRow';
export * from './save-switch';
