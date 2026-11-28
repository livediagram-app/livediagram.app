// This editor's own keys for the workbench code it runs (packages/workbench/README.md "Bindings"):
// bound by lib/workbench-bindings.ts, and read as they are by what cannot run the app (the pre-boot
// guard, the e2e fixtures), so this module imports nothing. NEVER change one in place: people's saved
// flags live under them.

/** The browser's debug flag that turns trace lines on in production (docs/specs/003-system-architecture/console-logging.md). */
export const DEBUG_STORAGE_KEY = 'livehuddle:debug';

/** The sessionStorage map of page to the time of its last guarded reload (docs/specs/016-platform/stale-builds.md "One reload guard"). */
export const RELOAD_GUARD_KEY = 'livehuddle:stale-chunk-reloads';

/** Set on window once the running app's chunk recovery is installed: the pre-boot guard then stands down. */
export const APP_RECOVERY_FLAG = '__livehuddleChunkRecovery';

/** The window event that asks the mounted host to open Settings on a category (`requestOpenSettings`). */
export const OPEN_SETTINGS_EVENT = 'livehuddle:open-settings';

/** The window event a floating panel sends as it arrives or leaves with no gesture of its own (docs/specs/008-canvas/quick-style-panel.md "Collisions"). */
export const PANEL_PRESENCE_EVENT = 'livehuddle:panel-presence';

/** The window event a corner panel layout write sends. livehuddle has no corner panels any more (the Map, the last, left:
 *  docs/specs/002-project-scope/not-in-livehuddle.md "The Map"), so nothing here sends it; the workbench's Quick Style
 *  placement still listens under this name. */
export const PANEL_LAYOUT_CHANGED_EVENT = 'livehuddle:panel-layout-changed';

/** The sessionStorage key of the search a `/new?q=` link hands the next start panel. */
export const START_QUERY_KEY = 'livehuddle:v2:start-query';

/** The localStorage prefix of "Not Now" on the move prompt after signing in, one key per account (`<prefix><userId>`). */
export const LOCAL_MOVE_DISMISSED_PREFIX = 'livehuddle:v2:local-move-dismissed:';

/** Test builds only: the localStorage key the e2e specs put a signed-in session under for E2EAuthBridge. */
export const E2E_SESSION_KEY = 'livehuddle:e2e:session';

/** The end-to-end suite's localStorage switch that keeps Real 3D from drawing (lib/real-3d/scene-draw-switch.ts). */
export const SCENE_DRAW_KEY = 'livehuddle:e2e:scene-draw';

/** The localStorage list of the tabs whose empty-tab card this browser has closed. */
export const EMPTY_CARD_DISMISSED_KEY = 'livehuddle:v2:empty-card-dismissed';

/** The localStorage key of the Format panel's configuration (docs/specs/008-canvas/format-panel.md). */
export const FORMAT_CONFIG_KEY = 'livehuddle:v2:format-config';

/** The localStorage key of the Spotlight panel's configuration (docs/specs/002-project-scope/not-in-livehuddle.md#the-presenting-tools-isometric-and-zen). */
export const SPOTLIGHT_CONFIG_KEY = 'livehuddle:v2:spotlight-config';

/** The localStorage key of the Hide Participant Cursors switch (docs/specs/012-collaboration/collaborator-enhancements.md). */
export const HIDE_CURSORS_KEY = 'livehuddle:v2:hide-cursors';

/** The localStorage prefix of the tabs a document was split on, one key per document (docs/specs/007-editor/split-view.md). */
export const SPLIT_VIEW_PAIR_PREFIX = 'livehuddle:v2:split-view-pair:';

/** The localStorage key of the width people chose for the split (docs/specs/007-editor/split-view.md). */
export const SPLIT_VIEW_FRACTION_KEY = 'livehuddle:v2:split-view-fraction';
