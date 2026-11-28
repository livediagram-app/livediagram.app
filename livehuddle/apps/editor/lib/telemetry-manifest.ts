// The category·action pairs the editor actually emits (docs/specs/017-telemetry/telemetry.md, issue #30).
//
// Pinned so telemetry can't drift silently. Emitting is fire-and-forget by
// design and the public dashboard only shows what ARRIVED, so a renamed or
// deleted event looks identical to a feature nobody used — there is no
// runtime signal at all. This list is that signal, enforced by
// telemetry-coverage.test.ts.
//
// Changing the editor's event vocabulary means updating THIS list and the
// taxonomy in docs/specs/017-telemetry/telemetry.md in the same change. That pairing is the
// whole point: the manifest catches the drift, the spec explains the event.
//
// Pairs only, not `type` values — types are open-ended by design (a shape
// kind, a template id, a help-article slug). The palette types, where drift
// is both invisible and costly, are pinned separately in
// packages/api-schema's PALETTE_TELEMETRY_TYPES.
export const EMITTED_EVENT_PAIRS: readonly string[] = [
  'Agent·Opened',
  'Canvas·Changed',
  'Canvas·Used',
  'Canvas·Zoomed',
  // Community (docs/specs/025-community/community.md "Telemetry"): publish, Edit Listing and Remove
  // From Community in the Share dialog.
  'Community·Changed',
  'Community·Copied',
  'Community·Removed',
  'Community·Shared',
  // Landing funnel (docs/specs/019-marketing/landing-funnel.md): a public-page CTA brought somebody to /new
  // ('Opened'), and that visit created a document ('Created'). `type` is the
  // CTA's source from the closed CTA_SOURCES table.
  'Cta·Created',
  'Cta·Opened',
  // Automations (docs/specs/013-workspace/automations.md "Telemetry"): a rule, draft or secret Created; a secret
  // Changed or Copied; a rule Toggled on or off, Deleted, Tested, or Ran by hand (components/automations).
  'Document·Changed',
  'Document·Copied',
  'Document·Created',
  'Document·Deleted',
  'Document·Duplicated',
  'Document·Exported',
  'Document·Loaded',
  'Document·Moved',
  'Document·Ran',
  'Document·Redone',
  // A share link revoked in the Share dialog (type ShareLink).
  'Document·Removed',
  'Document·Renamed',
  // A pass issued in the Share dialog, typed by its level (Edit / Participate / View).
  'Document·Shared',
  'Document·Tested',
  'Document·Toggled',
  'Document·Undone',
  'Element·Added',
  'Element·Changed',
  'Element·Copied',
  'Element·Deleted',
  'Element·Duplicated',
  'Element·Linked',
  // The selection locked, or one or every locked element unlocked (docs/specs/008-canvas/element-locking.md).
  'Element·Locked',
  'Element·Reordered',
  // A search submitted in the image picker (docs/specs/009-elements/image-search.md).
  'Element·Searched',
  'Element·Selected',
  'Element·Started',
  'Element·Toggled',
  'Element·Unlinked',
  'Element·Unlocked',
  // Playback started on a video element (docs/specs/009-elements/youtube-video.md),
  // or a search result attached to an image (docs/specs/009-elements/image-search.md).
  'Element·Used',
  'Error·Api',
  'Error·Client',
  // A recoverable problem: a slow document load, an api warning (docs/specs/017-telemetry/telemetry.md).
  'Error·Warning',
  // The facilitator baton (docs/specs/012-collaboration/facilitator.md): taken, handed on, stepped down. The
  // question is whether rooms use the role at all, never who held it.
  'Facilitator·Changed',
  'Facilitator·Ended',
  'Facilitator·Started',
  'Folder·Changed',
  'Folder·Cleared',
  'Folder·Created',
  'Folder·Deleted',
  'Folder·Moved',
  'Folder·Renamed',
  'Participant·Created',
  'Participant·Returned',
  'Search·Opened',
  'Search·Searched',
  'Search·Selected',
  'Session·Deleted',
  'Session·Opened',
  'Session·SignedOut',
  'Snapshot·Created',
  'Snapshot·Deleted',
  'Snapshot·Reverted',
  'Tab·Added',
  'Tab·Aligned',
  'Tab·Changed',
  'Tab·Cleared',
  'Tab·Closed',
  'Tab·Created',
  'Tab·Deleted',
  'Tab·Duplicated',
  'Tab·Imported',
  'Tab·Linked',
  'Tab·Loaded',
  'Tab·Moved',
  'Tab·Opened',
  'Tab·Removed',
  'Tab·Renamed',
  'Tab·Reordered',
  'Tab·Selected',
  'Team·Added',
  'Team·Moved',
  'Team·Removed',
  'Template·Used',
  'Theme·Changed',
  // Trash (docs/specs/013-workspace/trash.md): a trashed document's card, and the document restored from it.
  'Trash·Cleared',
  'Trash·Deleted',
  'Trash·Restored',
  'UI·Added',
  'UI·Changed',
  // A browser repair from the load-error screen (docs/specs/007-editor/load-recovery.md).
  'UI·Cleared',
  'UI·Closed',
  'UI·Copied',
  // Send to Plan's card made (liveworkspace/docs/specs/004-index/send-to-plan.md "Telemetry").
  'UI·Created',
  'UI·Ended',
  'UI·Moved',
  'UI·Opened',
  // Send to Plan refused by the index or the plan.
  'UI·Refused',
  'UI·Searched',
  'UI·Selected',
  'UI·Started',
  'UI·Toggled',
  'UI·Used',
  'UI·View',
];
