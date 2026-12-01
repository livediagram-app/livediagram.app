import { migrateStoredTab, type Tab } from '@liveplanner/project';

// How an imported tab lands on top of the tab receiving it.
//
// Pulled out of useTabImport so the merge RULE is testable on its own: what
// the import brings, what the receiving tab keeps, and — the part that was
// silently wrong — what must travel or the round trip loses meaning.
//
// `kind` and `layers` are in that last group. An exported Plan tab re-imported without its kind came back
// as an ordinary diagram (docs/specs/026-plan/plan-tabs.md). Without `layers`, every imported
// element's `layerId` dangles and the bands it was organised into are lost.
// A file is a stored tab like any other, so it is settled the same way on the way in (migrateStoredTab).
export function mergeImportedTab(receiving: Tab, imported: Tab): Tab {
  return mergeFields(receiving, migrateStoredTab(imported));
}

function mergeFields(receiving: Tab, imported: Tab): Tab {
  return {
    ...receiving,
    elements: imported.elements,
    kind: imported.kind ?? receiving.kind,
    // A Dashboard's rows and slots travel with its elements (docs/specs/026-plan/plan-tabs.md "Import and Export of a
    // Dashboard"); any other import leaves the receiving tab's layout alone.
    ...(imported.kind === 'dashboard' && imported.dashboard
      ? { dashboard: imported.dashboard }
      : {}),
    // A Form tab's form travels too (docs/specs/030-forms/forms.md "restored from a file"): without it the tab came in as
    // a Form tab with no form. Its link stays the original's; the copy is unpublished, its destination chosen again
    // when the project does not hold it.
    ...(imported.kind === 'form' && imported.form ? { form: imported.form } : {}),
    layers: imported.layers ?? receiving.layers,
    theme: imported.theme ?? receiving.theme,
    backgroundColor: imported.backgroundColor ?? receiving.backgroundColor,
    backgroundPattern: imported.backgroundPattern ?? receiving.backgroundPattern,
    backgroundOpacity: imported.backgroundOpacity ?? receiving.backgroundOpacity,
    patternColor: imported.patternColor ?? receiving.patternColor,
    backgroundPatternScale: imported.backgroundPatternScale ?? receiving.backgroundPatternScale,
    backgroundAnimationSpeed:
      imported.backgroundAnimationSpeed ?? receiving.backgroundAnimationSpeed,
    // The tab's finish, its tag colours and its Custom Colours ride the export as well, so a JSON export comes back
    // as it was: without them a Sketch tab came back Flexible, and tagged cards and swatches lost their colours.
    finish: imported.finish ?? receiving.finish,
    tagColours: imported.tagColours ?? receiving.tagColours,
    customColours: imported.customColours ?? receiving.customColours,
    // Tab-level typography rides the export too (docs/specs/006-project/per-tab-storage.md): without these an
    // exported tab using a tab font came back rendering in the default face.
    font: imported.font ?? receiving.font,
    defaultTextSize: imported.defaultTextSize ?? receiving.defaultTextSize,
    templateChosen: true,
  };
}
