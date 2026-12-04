import { migrateStoredTab, type Tab } from '@livehuddle/document';

// How an imported tab lands on top of the tab receiving it (docs/specs/020-import-export/markdown-import.md).
//
// Pulled out of useTabImport so the merge RULE is testable on its own: what
// the import brings, what the receiving tab keeps, and — the part that was
// silently wrong — what must travel or the round trip loses meaning.
//
// A file is a stored tab like any other, so it takes the same migrations on
// the way in (retired schemes, retired groups and docks).
export function mergeImportedTab(receiving: Tab, imported: Tab): Tab {
  return mergeFields(receiving, migrateStoredTab(imported));
}

function mergeFields(receiving: Tab, imported: Tab): Tab {
  return {
    ...receiving,
    elements: imported.elements,
    kind: imported.kind ?? receiving.kind,
    // The mode the tab opens in travels with it (docs/specs/007-editor/editor-modes.md).
    opensIn: imported.opensIn ?? receiving.opensIn,
    theme: imported.theme ?? receiving.theme,
    backgroundColor: imported.backgroundColor ?? receiving.backgroundColor,
    backgroundPattern: imported.backgroundPattern ?? receiving.backgroundPattern,
    backgroundOpacity: imported.backgroundOpacity ?? receiving.backgroundOpacity,
    patternColor: imported.patternColor ?? receiving.patternColor,
    backgroundPatternScale: imported.backgroundPatternScale ?? receiving.backgroundPatternScale,
    wallColor: imported.wallColor ?? receiving.wallColor,
    // Space Settings (docs/specs/011-theme/space-settings.md): weather and time of day travel as the floor does.
    weather: imported.weather ?? receiving.weather,
    timeOfDay: imported.timeOfDay ?? receiving.timeOfDay,
    // Tab-level typography rides the export too (docs/specs/006-document/per-tab-storage.md): without these an
    // exported tab using a tab font came back rendering in the default face.
    font: imported.font ?? receiving.font,
    defaultTextSize: imported.defaultTextSize ?? receiving.defaultTextSize,
    // The rest of a tab's style rides it too, so a JSON export comes back as it was (markdown-import.md "restored
    // exactly"): its finish, its animated backdrop's speed and its Custom Colours.
    finish: imported.finish ?? receiving.finish,
    backgroundAnimationSpeed:
      imported.backgroundAnimationSpeed ?? receiving.backgroundAnimationSpeed,
    customColours: imported.customColours ?? receiving.customColours,
    templateChosen: true,
  };
}
