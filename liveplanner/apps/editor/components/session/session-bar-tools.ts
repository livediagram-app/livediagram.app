'use client';

// The tab's tools in a Session tab's action bar (docs/specs/026-plan/session-tabs.md "The action bar"): the cluster
// (CanvasChrome) says whether AI and Style are offered and whether AI's panel is open, and every action bar claims
// them while it is on screen, so the cluster leaves them out and the bar draws them. A module store, like
// plan-cover-store.ts: the lazily loaded Session page and the chrome share no props. Only a change in what is offered
// notifies; the press handlers are kept beside it, read at the press.
import { useEffect, useSyncExternalStore } from 'react';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';

export type SessionBarToolsOffer = {
  // AI is offered (everyone who sees the cluster), and its panel is open.
  ai: boolean;
  aiOpen: boolean;
  // Style is offered (an Editor's: the cluster's Theme & Canvas brush).
  style: boolean;
};

export type SessionBarToolsHandlers = {
  ai?: ((button: HTMLElement) => void) | undefined;
  style?: (() => void) | undefined;
};

export const NO_SESSION_BAR_TOOLS: SessionBarToolsOffer = {
  ai: false,
  aiOpen: false,
  style: false,
};

let offer = NO_SESSION_BAR_TOOLS;
let handlers: SessionBarToolsHandlers = {};
let claims = 0;
const listeners = createListeners();

// What the cluster offers now and how to open each; listeners hear only a change in the offer.
export function publishSessionBarTools(
  next: SessionBarToolsOffer,
  on: SessionBarToolsHandlers,
): void {
  handlers = on;
  if (next.ai === offer.ai && next.aiOpen === offer.aiOpen && next.style === offer.style) return;
  offer = next;
  listeners.notify();
}

export function toggleSessionBarAi(button: HTMLElement): void {
  handlers.ai?.(button);
}

export function openSessionBarStyle(): void {
  handlers.style?.();
}

const serverOffer = () => NO_SESSION_BAR_TOOLS;
const serverFalse = () => false;

export function useSessionBarTools(): SessionBarToolsOffer {
  return useSyncExternalStore(listeners.subscribe, () => offer, serverOffer);
}

// An action bar is on screen: the cluster leaves AI and Style to it.
export function useSessionBarClaimed(): boolean {
  return useSyncExternalStore(listeners.subscribe, () => claims > 0, serverFalse);
}

// An action bar takes the tools while it is mounted (a count, so two bars swapping in one commit never drop them).
export function useClaimSessionBarTools(): void {
  useEffect(() => {
    claims += 1;
    listeners.notify();
    return () => {
      claims -= 1;
      listeners.notify();
    };
  }, []);
}

// A test's reset.
export function resetSessionBarTools(): void {
  offer = NO_SESSION_BAR_TOOLS;
  handlers = {};
  claims = 0;
  listeners.clear();
}
