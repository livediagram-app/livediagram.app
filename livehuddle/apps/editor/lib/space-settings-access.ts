// Who may change Space Settings (docs/specs/011-theme/space-settings.md "Share roles"), apart from the screen's words so
// the tab menu and the cluster read it without loading the sky tables.

/** Whether this session may open Space Settings: an Editor's alone, never a read-only session's. */
export function canChangeSpaceSettings({
  level,
  readOnly,
}: {
  level: string;
  readOnly: boolean;
}): boolean {
  return level === 'edit' && !readOnly;
}
