import type { Dispatch, SetStateAction } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { track, titleCaseType } from '@/lib/telemetry';
import { getTheme, recolourElementsForTheme } from '@/lib/themes';
import type { TemplateKind } from '@livediagram/templates';
import { templateTabName } from '@/lib/template-tab-name';
import type { Participant } from '@/lib/identity';
import { landTemplateOnTab, tabTakesTemplate } from './template-tab-set';
import {
  clearTabExamples,
  keepTabExamples,
  markTemplateExamples,
  type EditorMode,
  type Slide,
  type Tab,
} from '@livediagram/document';
import { announce } from '@liveworkspace/workbench/lib/announcer';

type SetState<T> = Dispatch<SetStateAction<T>>;
// The mode a chosen template's tab opens in (docs/specs/007-editor/editor-modes.md "Where the
// mode lives"): the Whiteboard draws, every other template is a diagram, Blank included, even on
// a tab that opened in Draw. An event-storming board has no mode to give (it is always Diagram).
// Undefined leaves the tab as is.
export function templateOpensIn(overrides: Pick<Tab, 'opensIn' | 'kind'>): EditorMode | undefined {
  if (overrides.opensIn) return overrides.opensIn;
  return overrides.kind ? undefined : 'diagram';
}

// Template and identity actions, lifted out of editor-page.tsx: choose a template from a start (mint the scaffold via
// the lazily-imported builders, recolour to the tab's theme, apply canvas overrides), and answer the visitor name prompt
// (docs/specs/007-editor/new-document-route.md). `confirmName` stays in the page (it's also wired into useShareLinks)
// and is passed in.
export function useTemplateFlow(opts: {
  activeId: string;
  // The live tab list, read only to check whether the tab a template is
  // about to land on is genuinely empty (see chooseTemplate's backstop).
  tabs: Tab[];
  selfParticipant: Participant;
  // The document's name, and naming it (docs/specs/007-editor/templates-by-mode.md "The document's name"): a template
  // picked on the first tab names a still-untitled document after itself.
  documentName: string;
  nameDocument: (name: string) => void;
  getViewportCenter: () => { x: number; y: number };
  commitTabs: (updater: (tabs: Tab[]) => Tab[]) => void;
  confirmName: () => void;
  setSelectedId: SetState<string | null>;
  setEditingId: SetState<string | null>;
  setSelfParticipant: SetState<Participant>;
  // The visitor name prompt (IdentityPrompt).
  setIdentityPromptOpen: SetState<boolean>;
  // Frames the tab once the template's elements have rendered (useTabEntryEffects).
  requestFit: () => void;
  // Puts down whatever tool is in hand, for Select (docs/specs/023-draw-mode/draw-mode.md "Opening tool"): a
  // template's content makes the tab one with content, and such a tab opens on Select.
  putToolDown: () => void;
  // Puts a presented template's slides on after the deck's own (docs/specs/012-collaboration/presentation-mode.md
  // "Decks a template seeds").
  appendSlides: (slides: readonly Slide[]) => void;
  // A tab a template adds has no server row to fetch yet (useEditorState's markTabLoaded).
}) {
  const {
    activeId,
    tabs,
    selfParticipant,
    documentName,
    nameDocument,
    getViewportCenter,
    commitTabs,
    confirmName,
    setSelectedId,
    setEditingId,
    setSelfParticipant,
    setIdentityPromptOpen,
    requestFit,
    putToolDown,
    appendSlides,
  } = opts;
  // The tabs as the editor holds them when a pick's builders have loaded (chooseTemplate).
  const tabsNow = useLatest(tabs);

  // The visitor name prompt: Join keeps the name typed (or the one they had), Cancel the one they had.
  const confirmIdentity = (name: string) => {
    if (name && name !== selfParticipant.name) setSelfParticipant((p) => ({ ...p, name }));
    confirmName();
    setIdentityPromptOpen(false);
  };
  const cancelIdentity = () => {
    confirmName();
    setIdentityPromptOpen(false);
  };

  const chooseTemplate = async (kind: TemplateKind) => {
    // Applying a template REPLACES the tab's elements, and a start only shows on an empty tab, so a pick landing on a
    // tab with work on it (a collaborator drew first) touches nothing rather than wipe the tab.
    if ((tabs.find((t) => t.id === activeId)?.elements.length ?? 0) > 0) return;
    // Telemetry (docs/specs/017-telemetry/telemetry.md): a template was applied; `type` is the kind.
    track('Template', 'Used', titleCaseType(kind));
    // A start on a tab is the new-tab entry (docs/specs/023-draw-mode/draw-mode.md "Telemetry").
    if (kind === 'whiteboard') track('Draw', 'Created', 'NewTab');
    confirmName();
    // Dynamic-import the heavy builders module only when the user
    // actually picks a template. The ~1700 lines of build* code stays
    // out of the editor's initial chunk; returning users opening an
    // existing document never download it.
    const {
      buildTemplate,
      templateCanvasOverrides,
      isDefaultDocumentName,
      templateSlides,
      templateExampleText,
      untitledNameForTemplate,
    } = await import('@/lib/template-builders');
    const centre = getViewportCenter();
    const rawElements = buildTemplate(kind, centre.x, centre.y);
    // Painted in the tab's own theme: a start picks no theme, so the template lands in the colours the tab already
    // wears (docs/specs/007-editor/start-diagramming.md "The panel"), and the tab's backdrop is left as it is. Sticky
    // notes keep their own colour, as `addBoxed` does; multi-colour themes tint each branch a different hue
    // (recolourElementsForTheme, docs/specs/011-theme/multicolour-themes.md), the same helper /new's create uses.
    const activeTab = tabs.find((t) => t.id === activeId);
    const theme = getTheme(activeTab?.theme);
    // Its example values are marked as they land (docs/specs/006-document/template-examples.md), so Clear Example
    // Content can empty them and nothing a person writes.
    const exampleText = templateExampleText(kind);
    const elements = markTemplateExamples(
      recolourElementsForTheme(rawElements, theme),
      exampleText,
    );
    const overrides = templateCanvasOverrides(kind);
    const opensIn = templateOpensIn(overrides);
    // Re-checked inside the commit (landTemplateOnTab): the tab may have gained a collaborator's
    // element while the builders loaded, and the scaffold must never replace it.
    // Decided before the commit, on the tabs as the editor holds them now (docs/specs/003-system-architecture/
    // react-state-and-effects.md "A handler decides before it commits"): a collaborator's work that came while the
    // builders loaded means the pick lands nothing, so it names nothing and nothing follows it. The commit re-checks
    // the tabs it applies to all the same.
    if (!tabTakesTemplate(tabsNow.current, activeId)) return;
    commitTabs((ts) =>
      landTemplateOnTab(ts, activeId, (active) => {
        // Any template but a blank one names the tab after itself (docs/specs/007-editor/templates-by-mode.md "The
        // tab's name"); a blank one leaves the name as it was.
        const name = templateTabName(kind);
        return {
          ...active,
          elements,
          templateChosen: true,
          ...(name ? { name } : {}),
          ...overrides,
          ...(opensIn ? { opensIn } : {}),
        };
      }),
    );
    // The first tab's template names a document still on a default name ("Untitled Flowchart",
    // docs/specs/007-editor/templates-by-mode.md "The document's name"); a name someone gave it stays.
    if (tabs[0]?.id === activeId && isDefaultDocumentName(documentName)) {
      const named = untitledNameForTemplate(kind);
      if (named !== documentName) nameDocument(named);
    }
    // A presented template runs as slides in its talk order, after whatever the deck already shows
    // (docs/specs/012-collaboration/presentation-mode.md "Decks a template seeds").
    if (activeTab) {
      const slides = templateSlides(kind, { ...activeTab, elements }, () => crypto.randomUUID());
      if (slides.length > 0) appendSlides(slides);
    }
    // The scaffold replaced the tab's content, so frame it. Blank leaves the view where it is.
    // It also turns the tab into one with content, which opens on the tool a mode starts with (Select, or Hand on a
    // touch-first screen): a pen picked up for the empty tab is put down, so its style panel doesn't sit over the board.
    if (elements.length > 0) {
      requestFit();
      putToolDown();
    }
    // Auto-select when a template produces a single element so the user can
    // immediately rename or edit it. Multi-element templates — and the now
    // truly-empty Blank template (zero elements) — leave the selection cleared.
    setSelectedId(elements.length === 1 ? elements[0]!.id : null);
    setEditingId(null);
  };

  // A template's example content (docs/specs/006-document/template-examples.md): Clear Example Content empties the
  // active tab's untouched example values, Keep It makes them the person's own. Each is one commit, one undo step.
  const clearExampleContent = () => {
    track('Template', 'Changed', 'ExampleCleared');
    commitTabs((ts) => clearTabExamples(ts, activeId));
    announce('Example content cleared');
  };
  const keepExampleContent = () => {
    track('Template', 'Changed', 'ExampleKept');
    commitTabs((ts) => keepTabExamples(ts, activeId));
    announce('Example content kept as your own');
  };

  return {
    chooseTemplate,
    confirmIdentity,
    cancelIdentity,
    clearExampleContent,
    keepExampleContent,
  };
}
