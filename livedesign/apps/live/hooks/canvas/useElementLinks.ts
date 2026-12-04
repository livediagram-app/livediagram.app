// Element link picker + link actions, lifted out of editor-page.tsx.
// Bundles the picker's open/anchor state with the four handlers that
// read or write an element's `link` field:
//
// - `linkPickerOpenForId`: which element's link picker is open (null =
//   closed). Drives the <LinkPickerDialog> gate in the page. The dialog
//   is a centred modal (styled like import/export), so no DOM anchoring
//   is needed any more.
// - `applyElementLink`: write a chosen link (tab / design / element /
//   url) onto the current selection, or remove it when passed null.
//   History-committed.
// - `followLink`: navigate — switch tab for tab/element links, full
//   page-load to another design, or open an external URL in a new tab.

import { useState } from 'react';
import { type Element, type ElementLink, type Tab } from '@livedesign/design';
import { apiUnfurl } from '@/lib/api-client';
import { relinkToScreen } from '@/lib/screen-link-choices';
import { isSafeFollowUrl } from '@liveworkspace/workbench/lib/url-safety';
import { track } from '@/lib/telemetry';
import {
  withLiveEmbedChoice,
  withLiveTab,
  type LiveTab,
  type LiveEmbedChoice,
} from '@liveworkspace/workbench/components/live-embed/choose-live-embed';

type ElementLinksDeps = {
  // The active selection resolved to ids. The link writers no-op on an
  // empty selection.
  currentSelectionIds: () => Set<string>;
  // History-aware element mutator (snapshots + emits the log).
  commit: (mapElements: (els: Element[]) => Element[]) => void;
  // Open tabs — followLink only switches to a tab that still exists.
  tabs: Tab[];
  setActiveId: (id: string) => void;
  setSelectedId: (id: string | null) => void;
  setEditingId: (id: string | null) => void;
  setFormatSourceId: (id: string | null) => void;
  // Full page-load navigation to another design (for design links).
  openDesign: (id: string) => void;
};

// The link picker's modes; `screen` is a wireframe tab's (docs/specs/007-editor/wireframe-pages.md "Setting a link").
export type LinkPickerMode = 'url' | 'tab' | 'design' | 'screen';

export function useElementLinks(deps: ElementLinksDeps) {
  const {
    currentSelectionIds,
    commit,
    tabs,
    setActiveId,
    setSelectedId,
    setEditingId,
    setFormatSourceId,
    openDesign,
  } = deps;

  // Link picker state. Lives at the page level (rather than inside
  // SelectionPopover, where the toolbar button used to host it) so the
  // right-click context menu can open it without reaching across
  // components. Holds the element id whose link is being edited.
  const [linkPickerOpenForId, setLinkPickerOpenForId] = useState<string | null>(null);
  // Which tab the link modal should open on (webpage / tab / design), set by
  // the context menu's split Link entries. null = let the dialog pick its own
  // default (the existing link's kind, else webpage).
  const [linkPickerInitialMode, setLinkPickerInitialMode] = useState<LinkPickerMode | null>(null);
  // Open the link picker for an element, optionally pre-selecting a mode.
  const openLinkPicker = (elementId: string, mode?: LinkPickerMode) => {
    setLinkPickerInitialMode(mode ?? null);
    setLinkPickerOpenForId(elementId);
  };

  // Apply a chosen link to the current selection, or remove it when
  // null. One entry point for every kind (tab / design / element /
  // url), history-committed. Multi-selection links them all the same.
  const applyElementLink = (link: ElementLink | null) => {
    const ids = currentSelectionIds();
    if (ids.size === 0) return;
    commit((els) =>
      els.map((el) => {
        if (!ids.has(el.id)) return el;
        if (link === null) {
          const { link: _drop, ...rest } = el;
          return rest;
        }
        return { ...el, link };
      }),
    );
    // Link-card unfurl (docs/specs/009-elements/link-cards.md): when a URL lands on a link-card, fetch its
    // preview ONCE here (the setter) and cache it on the element; peers get
    // it via the normal tab sync. Fails soft — the card shows the bare URL. Only a link card draws a preview,
    // so a URL linked from any other element is never sent to the unfurl endpoint.
    const linksACard =
      link?.kind === 'url' &&
      tabs.some((t) => t.elements.some((el) => ids.has(el.id) && el.type === 'link-card'));
    if (link?.kind === 'url' && linksACard) {
      const url = link.url;
      void apiUnfurl(url).then((meta) => {
        if (!meta) return;
        commit((els) =>
          els.map((el) =>
            ids.has(el.id) &&
            el.type === 'link-card' &&
            el.link?.kind === 'url' &&
            el.link.url === url
              ? // Key the cached meta to the REQUESTED url (the one on the
                // element's link), not the server's final post-redirect url —
                // otherwise a redirect (trailing slash / https / www, which is
                // most URLs) makes meta.url !== link.url and LinkCardView
                // discards the preview, so the card looks like it lost its link.
                // Cache ONLY the rendered fields — the unfurl response
                // also carries siteName/description the card never draws,
                // and spreading them here persisted them into every design.
                {
                  ...el,
                  meta: { url, title: meta.title, image: meta.image, favicon: meta.favicon },
                }
              : el,
          ),
        );
        track('Element', 'Changed', 'LinkUnfurled');
      });
    }
  };

  // The link handle's drop (docs/specs/007-editor/wireframe-pages.md "Setting a link"): that element alone takes a
  // link to the screen, keeping its transition when it already had a screen link. History-committed.
  const linkElementToScreen = (elementId: string, pageId: string) => {
    commit((els) =>
      els.map((el) =>
        el.id === elementId ? { ...el, link: relinkToScreen(el.link, pageId) } : el,
      ),
    );
    track('Element', 'Linked', 'Screen');
  };

  // A live embed's chosen file (liveworkspace/docs/specs/004-index/live-embeds.md "Making one") on the selected
  // embeds: its link and snapshot, history-committed.
  const applyLiveEmbed = (choice: LiveEmbedChoice) => {
    const ids = currentSelectionIds();
    if (ids.size === 0) return;
    commit((els) =>
      els.map((el) =>
        ids.has(el.id) && el.type === 'video' ? withLiveEmbedChoice(el, choice) : el,
      ),
    );
  };

  // A live embed's kept tab, from its tab chip (liveworkspace/docs/specs/004-index/live-embeds.md "Choosing a tab"): one
  // element by id, history-committed; null is the whole file.
  const applyLiveTab = (elementId: string, tab: LiveTab | null, fixed: boolean) => {
    commit((els) =>
      els.map((el) =>
        el.id === elementId && el.type === 'video' ? withLiveTab(el, tab, fixed) : el,
      ),
    );
    track('Element', 'Changed', 'LiveEmbedTab');
  };

  const followLink = (link: ElementLink) => {
    // A screen link is followed in Prototype mode, never in the editor
    // (docs/specs/007-editor/wireframe-pages.md "Clickable prototypes").
    if (link.kind === 'page' || link.kind === 'back') return;
    if (link.kind === 'tab' || link.kind === 'element') {
      if (!tabs.some((t) => t.id === link.tabId)) return;
      setActiveId(link.tabId);
      setSelectedId(null);
      setEditingId(null);
      setFormatSourceId(null);
      return;
    }
    if (link.kind === 'design') {
      // Navigate to a different design entirely. Same shape as
      // openDesign (which does a full-page load), so saves +
      // realtime room handoff land through the normal hydration
      // path on the destination route.
      openDesign(link.designId);
      return;
    }
    if (link.kind === 'url') {
      // Only open http/https/mailto: a stored `javascript:` / `data:` URL would
      // otherwise execute in our origin via window.open (noopener doesn't stop
      // it). normaliseUrl gates this at store time too; this is defence-in-depth
      // for older data. See @liveworkspace/workbench/lib/url-safety.ts.
      if (!isSafeFollowUrl(link.url)) return;
      // External address: new tab, noopener so the opened page can't
      // reach back into this one via window.opener.
      window.open(link.url, '_blank', 'noopener,noreferrer');
    }
  };

  return {
    linkPickerOpenForId,
    setLinkPickerOpenForId,
    linkPickerInitialMode,
    openLinkPicker,
    applyElementLink,
    applyLiveEmbed,
    applyLiveTab,
    linkElementToScreen,
    followLink,
  };
}
