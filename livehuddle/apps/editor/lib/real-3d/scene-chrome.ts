// What over Real 3D's scene is the editor's own chrome rather than the scene: a pointer there is not on a piece, so
// it neither presses one (useScenePresses) nor hovers one (PieceHoverTip), however a pick through that point would
// land (docs/specs/008-canvas/3d-view.md "Editing in 3D").

/** The editor's own controls: handles, toolbars, menus, dialogs, buttons and fields. */
export const SCENE_CONTROLS =
  'button, input, textarea, select, a, [role="toolbar"], [role="menu"], [role="dialog"], [data-selection-grips] *';

/** Controls, plus the panels standing over the scene: the Call dock, the corner cluster and the call's own pieces. */
const SCENE_CHROME = `${SCENE_CONTROLS}, [data-call-dock], [data-cluster-buttons], [data-talking-bars], [data-call-bubbles], [data-call-maximised], [data-receptionist], [data-receptionist-bubble]`;

/** Whether an event's target is chrome over the scene (not the scene, and not a piece's own drawing). */
export function overSceneChrome(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(SCENE_CHROME) !== null;
}
