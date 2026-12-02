'use client';

// A page's place for the Quick Style bar on a phone (docs/specs/008-canvas/quick-style-panel.md "On a phone, in
// Appearance"): in its title-bar row, where the rows' headless sheets portal. Empty and boxless (`contents`), so it
// takes no room and no gap.
import { useLayoutEffect, useState } from 'react';
import { clearQuickStyleBarSlot, setQuickStyleBarSlot } from '@/lib/quick-style-bar-slots';

export function QuickStyleBarSlot({ pageId }: { pageId: string }) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (!el) return;
    setQuickStyleBarSlot(pageId, { el });
  }, [el, pageId]);
  useLayoutEffect(() => {
    if (!el) return;
    return () => clearQuickStyleBarSlot(pageId, el);
  }, [el, pageId]);
  return <div ref={setEl} data-quick-style-bar-slot="" className="contents" />;
}
