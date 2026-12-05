'use client';

// The welcome wizard's host (docs/specs/030-knowledgebase/welcome-wizard.md), always mounted with the editor's
// dialogs: it reads only whether the wizard shows, and the wizard's code (its steps, previews and art) is fetched the
// first time it does, never on the editor's first load.
import dynamic from 'next/dynamic';
import { useWelcomeShown } from './useWelcomeShown';

const WelcomeWizardHost = dynamic(
  () => import('./WelcomeWizard').then((m) => m.WelcomeWizardHost),
  { ssr: false },
);

export function WelcomeHost() {
  return useWelcomeShown() ? <WelcomeWizardHost /> : null;
}
