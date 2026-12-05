'use client';

import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';
import dynamic from 'next/dynamic';
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EditorHeader } from '@/components/chrome/EditorHeader';
import { ApiErrorPage } from '@liveworkspace/workbench/components/chrome/ApiErrorPage';
import type { NewDocumentSettings } from './new-document-settings';
import { DocumentLoading } from '@/components/chrome/DocumentLoading';
import { OpeningScreen } from '@/components/chrome/OpeningScreen';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useCtaAttribution } from './useCtaAttribution';
import { apiCreateDocument, apiLoadSelf, apiSaveSelf } from '@/lib/api-client';
import {
  createFailureCopy,
  createIdsFor,
  type CreateFailure,
  type CreateIds,
} from './create-failure';
import { offlineCreateDocument } from '@/lib/offline/offline-store';
import { isOfflineLocation } from '@/lib/save-locations';
import { useNewDocumentLocation } from './useNewDocumentLocation';
import { randomColor, randomName, type Participant } from '@/lib/identity';
import { firstVisitName } from '@/app/document/[id]/resolve-participant';
import { titleCaseType, track } from '@/lib/telemetry';
import { trackDailyReturn } from '@/lib/daily-return';
import { markNameConfirmed } from '@/lib/local-identity';
import { ensureGuestIdentity } from '@/lib/guest-identity';
import { ensureGuestToken } from '@/lib/guest-token';
import { useSignedGuestId } from '@/hooks/persistence/useSignedGuestId';
import { untitledNameForTemplate, type TemplateKind } from '@liveknowledge/templates';
import { CREATION_INTENT } from '@liveknowledge/api-schema';
import {
  choosePlacementAgainUrl,
  newDocumentKind,
  newDocumentQuery,
  newDocumentStartsBlank,
  newDocumentStructure,
  placementParamsFromSearch,
} from '@/lib/new-document-params';
import { useBackOutOnRestore } from '@liveworkspace/workbench/hooks/ui/useBackOutOnRestore';
import { themeTelemetryLabel } from '@/lib/theme-telemetry-label';
import { useResolveSelf } from '@liveworkspace/workbench/hooks/persistence/useResolveSelf';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { handStartQuery } from '@liveworkspace/workbench/components/start/start-query';
import {
  offerKnowledgebaseStart,
  queueStructurePick,
} from '@/components/start/knowledgebase-start';
import { offerWelcome } from '@/lib/knowledge-welcome/welcome-offer';
import { NEW_DOCUMENT_THEME_ID, newDocumentContent } from '@/lib/new-document-content';
import { newKnowledgebaseTakesCaret, wantTitleFocus } from '@/lib/page-title-focus';

// In-place handoff (docs/specs/007-editor/new-document-route.md): once a document is created, this page
// renders the editor itself under the rewritten /document/<id> URL instead of paying for a second page
// load. `loadEditor` is also called on mount to fetch the chunk ahead; if it still isn't in at
// handoff, the opening screen holds at its "opening" stage.
const loadEditor = () => import('@/app/document/[id]/editor-page');
const EditorPage = dynamic(loadEditor, {
  ssr: false,
  loading: () => <OpeningScreen />,
});

// Dedicated create-new flow, see docs/specs/007-editor/new-document-route.md. Owns identity bootstrap and the
// "commit a new document" handoff: it asks nothing, makes the document the URL names (`?template=`, `?blank=1`, one
// that opens on its start, or one whose start picks `?structure=`) as it mounts, and hands it to the editor in place.
const PENDING_SELF: Participant = {
  id: 'pending',
  name: 'Guest',
  color: '#0ea5e9',
  status: 'online',
};

export default function NewDocumentPage() {
  // Stable placeholder so the first paint matches the SSG render; the
  // real participant lands once the identity has resolved.
  // Sign-in wiring (token provider + guest to authed migration), the same
  // hook as the editor route; see hooks/useAccountBootstrap.ts.
  const { authLoaded, sessionAnswered, accountUserId, accountDisplayName } = useAccountBootstrap();

  // Who is creating (docs/specs/003-system-architecture/react-state-and-effects.md): derived during render.
  // The base is the account id once auth has settled, else the guest id read from its store, with a name and
  // colour seeded once per visit. `selfOverride` holds what replaces it: the stored profile, or the commit's
  // fallback. Until auth settles it is the 'pending' placeholder.
  // A guest's id is the SIGNED one, resolved before any owner-scoped call
  // (docs/specs/014-identity/auth-and-guest-access.md "Signed guest ids"): until then `self` stays
  // 'pending', which gates every owner-scoped read below.
  const guestId = useSignedGuestId(authLoaded, accountUserId);
  const [guestSeed] = useState(() => ({ name: randomName(), color: randomColor() }));
  // A signed-in person is seeded with their account name, as the editor seeds them; a guest with the random one.
  const seedName = firstVisitName(accountUserId, accountDisplayName, guestSeed.name);
  const seed = useMemo(
    () => ({ name: seedName, color: guestSeed.color }),
    [seedName, guestSeed.color],
  );
  const [selfOverride, setSelf] = useState<Participant | null>(null);
  const baseId = authLoaded ? (accountUserId ?? guestId) : null;
  const self: Participant =
    selfOverride && (baseId === null || selfOverride.id === baseId)
      ? selfOverride
      : baseId
        ? { id: baseId, name: seed.name, color: seed.color, status: 'online' }
        : PENDING_SELF;
  const [submitting, setSubmitting] = useState(false);
  // Set once the created document has been handed to the in-place editor. The ref mirrors it for the
  // bfcache listener, which must stand down once this document IS the editor.
  const [openedId, setOpenedId] = useState<string | null>(null);
  const handedOff = useRef(false);
  // Set when the create fails: the card's copy and action (create-failure.ts). Shows instead of
  // navigating to the editor for a document that was never persisted (which would 404). The ref
  // keeps the last attempt's args so Retry can re-run the exact same create.
  const [createError, setCreateError] = useState<CreateFailure | null>(null);
  const lastCreateArgs = useRef<{
    kind: TemplateKind | null;
    // Where it goes (new-document-settings.ts): store and placement, decided at commit.
    settings: NewDocumentSettings;
    // The ids it wrote under, reused by its Retry (createIdsFor).
    ids: CreateIds;
  } | null>(null);

  // Landing funnel (docs/specs/019-marketing/landing-funnel.md): the public-page CTA that brought this visit
  // here, if any. Counts the arrival now and the document once it's committed.
  const cta = useCtaAttribution();

  // Where a new document is stored: Offline for a guest (docs/specs/006-document/save-locations.md), decided at
  // commit.
  const { resolveSaveLocation } = useNewDocumentLocation({
    authLoaded,
    sessionAnswered,
    accountUserId,
  });

  useEffect(() => {
    document.title = 'New Knowledgebase | liveknowledge';
    // Fetch the editor's chunk while identity + the create run. Fire-and-forget: a failure here
    // just leaves `dynamic` to retry the import at handoff.
    loadEditor().catch(() => {});
  }, []);

  // Back/forward-cache restore: /new creates as it mounts, so a restore would either strand the person on a frozen
  // "Creating…" screen or (re-firing the create) trap Back behind a page that always navigates forward again. It
  // backs out to the page that opened /new instead.
  useBackOutOnRestore(handedOff);

  useLayoutEffect(() => {
    // Wait for auth to settle so guest vs signed-in is known.
    if (!authLoaded) return;
    // Daily-active-returns signal (docs/specs/017-telemetry/telemetry.md): once-per-browser-per-UTC-day,
    // gated inside the helper.
    trackDailyReturn(!!accountUserId);
  }, [authLoaded, accountUserId]);
  // The stored profile, once the id is known: the account's, or a guest's signed one.
  const selfId = authLoaded ? (accountUserId ?? guestId) : null;
  useEffect(() => {
    if (!selfId) return;
    const local: Participant = { id: selfId, name: seed.name, color: seed.color, status: 'online' };
    let cancelled = false;
    void (async () => {
      const stored = await apiLoadSelf(selfId).catch(() => null);
      if (cancelled) return;
      if (stored) {
        setSelf({ ...stored, status: 'online' });
      } else {
        await apiSaveSelf(local).catch(() => {});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selfId, seed]);
  // Identity for the commit path. The session's chunk loads deferred, so a fast
  // click-through (or an e2e robot) can reach Create while `self` is still
  // the 'pending' placeholder — the identity bootstrap above hasn't run.
  // Creating then would file the document under the literal owner "pending":
  // a shared id every raced visitor collides on, and one the editor route
  // (fetching with the real id) 404s. So the commit resolves identity
  // itself: wait out the bootstrap (bounded — authLoaded flips by the
  // 5 s auth timeout at the latest), then fall back to the guest id.
  const { resolveSelf } = useResolveSelf(self, setSelf, ensureGuestIdentity);

  // Single commit point, shared by the create on mount and Retry. Every new document starts on the Default theme; we
  // persist the document so the editor route lands on a real row.
  const themeId = NEW_DOCUMENT_THEME_ID;
  const commitNewDocument = async (
    templateKind: TemplateKind | null,
    settings: NewDocumentSettings,
    // Set by Retry: the failed attempt's ids, so a create that did land is not made twice.
    retrying: CreateIds | null = null,
  ) => {
    if (submitting) return;
    setSubmitting(true);
    // A `?q=` preset becomes the search in the new document's start (start-query.ts).
    handStartQuery(newDocumentQuery(window.location.search));
    const startsBlank = newDocumentStartsBlank(window.location.search);
    // Save location (docs/specs/006-document/save-locations.md): only Offline takes the offline branch.
    const offline = isOfflineLocation(settings.saveLocation);
    const { documentId, tabId } = createIdsFor(retrying);
    // A knowledgebase made with nothing asked opens on its start screen (docs/specs/030-knowledgebase/
    // describe-to-set-up.md "The start screen"); a blank asked for (`?blank=1`, `?start=blank`) or a template does not.
    // A structure asked for (`?structure=<id>`) is waiting on that start, for it to pick at once.
    const structure = newDocumentStructure(window.location.search);
    if (structure) queueStructurePick(tabId, structure);
    else if (!startsBlank && !templateKind) offerKnowledgebaseStart(tabId);
    // Every knowledgebase made here offers its creator the welcome wizard, after its start
    // (docs/specs/030-knowledgebase/welcome-wizard.md "When it shows, and to whom").
    offerWelcome(documentId);
    // A Retry re-runs the create, not the preference write below.
    lastCreateArgs.current = { kind: templateKind, settings, ids: { documentId, tabId } };
    // Named after its template ("Untitled Diagram"); renamed in the editor.
    const documentName = untitledNameForTemplate(templateKind);
    markNameConfirmed();
    // Never create as the 'pending' placeholder — see resolveSelf above.
    const settleIdentity = resolveSelf;
    // The one blank page of a knowledgebase made from no template or a blank one; null for a template's pages.
    let blankPageId: string | null = null;
    // Inside the try: an identity or template that fails to load shows the Retry card too, never a
    // screen stuck on "Creating your document".
    try {
      // A document kept Offline has no owner on the server to wait for (docs/specs/006-document/offline-mode.md
      // "Instant open"): identity settles in the background while it opens. A cloud create needs the owner.
      const cloudOwner = offline ? null : await settleIdentity();
      if (offline) {
        // Except a first visit's guest token (offline-mode.md "Instant open"): fetching one leaves the page for the
        // accounts site and comes back to this /new address, so a create begun first would run again on the way back.
        // Taken first, the document is made once; a returning guest's token is already here and this answers at once.
        await ensureGuestToken();
        void settleIdentity().catch((err: unknown) =>
          debugLog(`[new] background identity failed: ${String(err)}`),
        );
      }
      // The template's tabs, or one blank tab: its start open unless a blank was asked for (new-document-content.ts).
      const { tabs, tab } = await newDocumentContent({
        templateKind,
        themeId,
        tabId,
        templateChosen: templateKind !== null || startsBlank,
      });
      if (newKnowledgebaseTakesCaret(templateKind)) blankPageId = tab.id;
      if (offline) {
        // Offline Mode (docs/specs/006-document/offline-mode.md): create the document in IndexedDB only. This
        // also registers its id so every later load / save routes local.
        await offlineCreateDocument(
          { id: documentId, name: documentName, tabs: tabs ?? [tab] },
          Date.now(),
        );
      } else {
        // Placement rides the create (docs/specs/007-editor/new-document-route.md): a /new?folder= / ?team=
        // context is filed by the same write, or the create is refused by name and nothing is written.
        const owner = cloudOwner ?? (await settleIdentity());
        // Its pages' owner is their creator when signed in, which the api sets from the credentials
        // (verification.md "The owner"); a guest's carry none.
        await apiCreateDocument(owner.id, {
          id: documentId,
          name: documentName,
          tabs: tabs ?? [tab],
          // Passed through as given: absent is no choice (a default folder may answer), a null
          // folder the root chosen on purpose (docs/specs/013-workspace/default-folders.md).
          teamId: settings.teamId,
          folderId: settings.folderId,
          // What it opens as, captured now and never re-derived
          // (docs/specs/013-workspace/default-folders.md): with no place chosen, the server files it
          // in the person's default folder for it.
          intent: CREATION_INTENT,
        });
      }
    } catch (err) {
      // Create FAILED (network / 5xx / a refused placement for cloud, or no IndexedDB for
      // offline). Don't navigate to an editor for a document that was never persisted (that
      // lands on a 404). Surface the error card instead: Retry re-runs this exact create from
      // lastCreateArgs; a refused placement offers another place.
      const failure = createFailureCopy(err);
      debugLog(`[new] create failed action=${failure.action}`);
      setSubmitting(false);
      setCreateError(failure);
      return;
    }
    // Anonymous telemetry (docs/specs/017-telemetry/telemetry.md): a document was created. No id or name is
    // sent — the `type` records only whether it's an Offline or Cloud document
    // (docs/specs/006-document/offline-mode.md). The chosen theme is recorded separately below.
    track('Document', 'Created', offline ? 'Offline' : 'Cloud');
    track('Theme', 'Changed', themeTelemetryLabel(themeId));
    if (templateKind) track('Template', 'Used', titleCaseType(templateKind));
    cta.trackCreated();
    // Created straight into a team library: the same Team·Added·Document an Explorer move into a
    // team sends (docs/specs/017-telemetry/telemetry.md), only reached once the create, and so
    // its placement, succeeded.
    if (!offline && settings.teamId) track('Team', 'Added', 'Document');
    // Hand off in place: the editor URL takes /new's history entry, and the editor mounts here,
    // reading the id from the rewritten path exactly as a direct visit would.
    handedOff.current = true;
    // A new knowledgebase opens with the caret in its first page's Title (knowledgebases-and-pages.md "A
    // knowledgebase"); a template's page already has its writing, so it takes none.
    if (blankPageId) wantTitleFocus(blankPageId);
    window.history.replaceState(null, '', `/document/${documentId}`);
    setOpenedId(documentId);
  };

  // Every create from /new goes where new documents go by default (docs/specs/007-editor/new-document-route.md): Offline
  // for a guest, liveknowledge for a signed-in person or anyone with a /new?folder= / ?team= context
  // (docs/specs/006-document/save-locations.md), and that context when there is one; without one the index files it
  // at the root of the person's space.
  const createByDefault = async (kind: TemplateKind | null) => {
    const placement = placementParamsFromSearch(window.location.search);
    const placed = !!(placement.folderId || placement.teamId);
    const saveLocation = await resolveSaveLocation(placed, resolveSelf);
    await commitNewDocument(kind, { saveLocation, ...placement, placementChosen: placed });
  };

  // The create fires on mount: commitNewDocument waits out the identity bootstrap itself (resolveSelf), so firing at
  // once is safe. The ref makes it once-only under Strict Mode's double-invoked effects.
  const created = useRef(false);
  const createOnMount = useEffectEvent(() => {
    const kind = newDocumentKind(window.location.search);
    // A template link's adoption signal (docs/specs/017-telemetry/telemetry.md): a fixed preset, never user content.
    // A structure's link is a template link: the structures are liveknowledge's templates.
    if (kind || newDocumentStructure(window.location.search)) track('UI', 'Used', 'TemplateLink');
    void createByDefault(kind);
  });
  useEffect(() => {
    if (created.current) return;
    created.current = true;
    createOnMount();
  }, []);

  // Keyed on the id so a second handoff (not reachable today) would remount a fresh editor.
  if (openedId) return <EditorPage key={openedId} />;

  if (createError) {
    return (
      <div className="flex h-dvh flex-col">
        <EditorHeader />
        <main className="relative flex-1 bg-slate-50 dark:bg-slate-950">
          <ApiErrorPage
            eyebrow={createError.eyebrow}
            title={createError.title}
            message={createError.message}
            retryLabel={createError.actionLabel}
            retryIcon={createError.action === 'retry'}
            onRetry={() => {
              if (createError.action === 'explorer') {
                window.location.assign(explorerHref(''));
                return;
              }
              if (createError.action === 'choose') {
                // The refused placement would be refused again: make it without one.
                window.location.assign(choosePlacementAgainUrl(window.location.search));
                return;
              }
              setCreateError(null);
              const a = lastCreateArgs.current;
              if (a) void commitNewDocument(a.kind, a.settings, a.ids);
            }}
          />
        </main>
      </div>
    );
  }

  // The opening screen, at its "creating" stage, holds the screen from mount to the handoff
  // (docs/specs/007-editor/new-document-route.md). The editor's own load renders the same screen, so create → open reads
  // as one moment. Create failures fall through to the retryable error card above.
  return <DocumentLoading stage="creating" />;
}
