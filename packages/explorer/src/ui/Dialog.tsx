'use client';

import type { ReactNode } from 'react';
import { Dialog as Shell, type DialogProps } from '@liveworkspace/ui';

// @liveworkspace/ui's Dialog shell (packages/ui/src/dialog/Dialog.tsx), drawn while mounted: the Explorer's dialogs
// mount only while open, so it is always open. The dim backdrop and centred panel, Escape and a press on the
// backdrop to close, focus kept inside while open and handed back after; the larger sizes fill a phone's screen.
// Callers compose their own header, body and footer from the compact parts below.

export function Dialog(props: Omit<DialogProps, 'open'> & { ariaLabel: string }) {
  return <Shell open {...props} />;
}

// The one close every modal header wears (liveworkspace/docs/specs/022-interface-design/close-button.md).

export function DialogFooter({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3 dark:border-slate-800">
      {children}
    </div>
  );
}
