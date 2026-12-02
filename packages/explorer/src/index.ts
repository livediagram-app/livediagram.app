// @liveworkspace/explorer: the One Explorer UI, built once and rendered by every app at its own /explorer
// (README.md). Small on purpose: the Explorer, its two dialogs a host may open on its own, the editor's
// panel, and the view helpers a host's router needs.

export { Explorer, type ExplorerProps } from './explorer/Explorer';
export { holdSearchFocus, searchClosed } from './search/handoff';
export { searchMoreFor } from './search/more';
export { ExplorerSkeleton } from './explorer/ExplorerSkeleton';
export {
  EXPLORER_POPOVER_HEIGHT,
  EXPLORER_POPOVER_WIDTH,
  ExplorerPanel,
  type ExplorerPanelProps,
  type PanelLayout,
} from './panel/ExplorerPanel';
export { useOpenItem } from './panel/useOpenItem';
export { MoveToFolderDialog, type MoveToFolderDialogProps } from './dialogs/MoveToFolderDialog';
export type { PickerFolder, PickerTeam, Destination } from './dialogs/PlacementBrowser';
export {
  ShareDialog,
  type ShareDialogProps,
  type ShareTab,
  type ShareTeamMember,
  type ShareTeamRead,
  type ShareView,
  type ShareHandOver,
  type ShareHelpArticle,
  type ShareHelpHref,
  type ShareIdentity,
  type ShareNotify,
  type ShareTelemetry,
} from './dialogs/ShareDialog';
export { SECTION_LABEL as SHARE_SECTION_LABEL } from './dialogs/share/parts';
export {
  ShareDialogWithCommunity,
  type CommunityShareInput,
} from './dialogs/ShareDialogWithCommunity';
export {
  explorerPath,
  sameView,
  viewFromLocation,
  DEFAULT_BASE_PATH,
  SIDEBAR_LABELS,
  VIEW_TITLES,
  type ExplorerView,
  type ExplorerViewKind,
} from './views';
export {
  ITEM_PARAM,
  resolveItemView,
  viewOfItem,
  viewOfLocalItem,
  type ItemViewer,
} from './item-view';
export { kindWords, heroWords, type AppFilter, type HeroWords, type Words } from './words';
export type { LensOption, LensTelemetryType } from './lens';
export type { FolderShown, NavigateOptions } from './explorer/context';
export type { HelpHref } from './explorer/context';
// The icon an item's row or card draws when its host has no picture for it, for a host's own fallback.
export { ItemIcon } from './ui/icons';
export type {
  ItemHref,
  ItemPlace,
  ItemRef,
  LinkComponent,
  Placement,
  RenderAppLogo,
  RenderItemMark,
  RenderThumbnail,
  InboxActions,
  InboxComment,
  InboxHost,
  InboxHeaderAction,
  InboxLocalRows,
  InboxTarget,
  InboxTelemetry,
  InboxVerb,
  Located,
  ShareHost,
  ShareHostTelemetry,
  ShareUrl,
  TeamRef,
  HomeTelemetry,
  OrganiseEvent,
  OrganiseTelemetry,
} from './types';
export { placementDefaultTelemetry } from './types';
export {
  DRIVE_MARKS_MIN_GAP_MS,
  type DriveMarksClient,
  type ExplorerDriveHost,
} from './drive/useDriveMarks';
export {
  DefaultFoldersSettings,
  type DefaultFoldersSettingsProps,
} from './defaults/DefaultFolders';
export { defaultEntries, type DefaultEntry, type DefaultFolderOption } from './defaults/entries';
export {
  handTemplatePick,
  readTemplatePick,
  takeTemplatePick,
  moveOnTemplatePick,
  type TemplatePickHandoff,
} from './defaults/template-pick';
export type {
  WelcomeManifest,
  WelcomeOptions,
  WelcomeStart,
  WelcomeTelemetryType,
} from './welcome/types';
export type { SidebarLink } from './explorer/host';
export { useThisBrowserList, type ThisBrowserHost } from './explorer/ThisBrowser';
export type { ThisBrowserItem } from './this-browser';
export { WorkKinds, defaultTemplateHref, type TemplateHref } from './hero/WorkKinds';
export { WORK_KINDS, workTiles, type WorkKind, type WorkTile } from './hero/work-kinds';
export {
  createExplorerAccounts,
  AccountsError,
  PEOPLE_MAX,
  type ExplorerAccounts,
  type ExplorerPerson,
} from './data/accounts';
export {
  createTeamsHost,
  teamErrorMessage,
  TeamsError,
  type AnsweredInvitation,
  type InviteLink,
  type MyTeams,
  type PendingInvitation,
  type RemovedMember,
  type TeamDetails,
  type TeamMember,
  type TeamResult,
  type TeamRole,
  type TeamsHost,
  type TeamsHostOptions,
} from './data/teams';
export type { ViewModeTelemetry } from './explorer/extras';
export type { PrefetchItem } from './explorer/intent-prefetch';
export { placeHash } from './place';
export type {
  GalleryHost,
  GalleryImage,
  GalleryUse,
  GalleryUsage,
  ImportHost,
  ImportSource,
  ItemMenuHost,
  ItemMenuVerb,
  LibraryHostProps,
  LibraryShape,
  RenameResult,
  ShapeLibrariesHost,
  ShapeLibrary,
} from './library/types';
export {
  appLibraryHosts,
  everyAppLibraryHosts,
  uploadRefusal,
  type AppLibraryHosts,
} from './library/http';
export { ItemHistoryDialog } from './library/ItemHistoryDialog';
export type { HistoryExtras, HistoryPin } from './library/HistoryDialog';
