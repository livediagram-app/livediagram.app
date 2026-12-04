// Per-card mini illustrations for the landing-page feature grids.
//
// Each export is a small picture of what its card describes. Every card that shows the Space shows a real capture of
// it (./feature-art/captures); the rest are the panels the editor opens, with its own labels and layout (the games,
// the Mini View, History, sharing, teams, the timeline, the API). Panel motion is pure CSS (fa-* classes + keyframes
// in app/feature-art/*.css) so it survives the static export with no JS and settles under prefers-reduced-motion.
// This barrel re-exports them so callers keep importing from '@/components/FeatureArt'.
export * from './feature-art/captures';
export * from './feature-art/spaces';
export * from './feature-art/spaces-notes';
// The meeting tools: the Timer and Stopwatch pieces, the facilitator baton.
export { SessionToolsArt } from './feature-art/features-more';
export { FacilitatorArt } from './feature-art/room';
// Being in the Space together, and sharing it.
export { PresenceArt, RealtimeArt } from './feature-art/together';
export { ExpiryArt, RevokeArt, ShareLinksArt, TeamsArt } from './feature-art/sharing';
export { ApiArt } from './feature-art/foundations';
export * from './feature-art/calls';
// Calls started from the other apps: the Call button, the Wrap Up and Send to Plan.
export { CallFromItemArt, WrapUpArt } from './feature-art/calls-from-items';
// The panels a Space opens: the games, the Mini View, snapshots and automations.
export * from './feature-art/space-games';
export * from './feature-art/space-mini-view';
export * from './feature-art/space-panels';
