// Which knowledgebases this browser tab offers the welcome wizard on (docs/specs/030-knowledgebase/welcome-wizard.md
// "When it shows, and to whom"): each one `/new` or create in place just made, until Finish or Skip ends it. Kept in
// sessionStorage, so a reload keeps it and nothing about it is ever stored on the knowledgebase: no other person,
// device or browser tab sees it, and a knowledgebase made before never does. Storage that throws offers nothing.
import { useSyncExternalStore } from 'react';

const KEY_PREFIX = 'liveknowledge:v2:welcome-offered:';
/** A browser tab that never offers the wizard: the e2e harness sets it, so every spec that makes a knowledgebase
 *  lands on it as before; the one spec of the wizard leaves it unset. */
export const WELCOME_OFF_KEY = 'liveknowledge:v2:welcome-off';

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const keyOf = (documentId: string) => `${KEY_PREFIX}${documentId}`;

/** Offers the wizard on the knowledgebase just made in this tab. */
export function offerWelcome(documentId: string): void {
  try {
    if (sessionStorage.getItem(WELCOME_OFF_KEY) === '1') return;
    sessionStorage.setItem(keyOf(documentId), '1');
  } catch {
    // No storage: the knowledgebase opens without its wizard.
  }
  notify();
}

/** Ends the wizard for good: Finish or Skip. */
export function closeWelcome(documentId: string): void {
  try {
    sessionStorage.removeItem(keyOf(documentId));
  } catch {
    // Nothing kept, nothing to remove.
  }
  notify();
}

/** Whether the knowledgebase is offered the wizard in this tab, read outside React. */
export function welcomeOffered(documentId: string | null | undefined): boolean {
  if (!documentId) return false;
  try {
    return sessionStorage.getItem(keyOf(documentId)) === '1';
  } catch {
    return false;
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Whether the knowledgebase is offered the wizard, following offers and closes. */
export function useWelcomeOffered(documentId: string | null | undefined): boolean {
  return useSyncExternalStore(
    subscribe,
    () => welcomeOffered(documentId),
    () => false,
  );
}
