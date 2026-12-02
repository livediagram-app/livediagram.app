'use client';

// The Assets tab's switch (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): Images, Shapes and
// Walkthroughs, where the host keeps each, one shown at a time. Each segment is the kind's own address, so the switch
// moves the page as the tabs do, and the kind picked is kept in this browser for the next time Assets opens. A
// radiogroup: the arrow keys move and pick.

import { useRef, type ReactNode } from 'react';
import { useExplorer } from '../explorer/context';
import { useAssetKinds } from '../explorer/space-tabs/SpaceTabs';
import {
  ASSET_LABELS,
  assetViewOf,
  writeAssetKind,
  type AssetKind,
} from '../explorer/space-tabs/space';
import { ImageIcon, ShapesIcon, WalkthroughIcon } from '../ui/library-icons';

const ICONS: Record<AssetKind, () => ReactNode> = {
  gallery: () => <ImageIcon />,
  'shape-libraries': () => <ShapesIcon />,
  walkthroughs: () => <WalkthroughIcon />,
};

export function AssetSwitch({ kind, team }: { kind: AssetKind; team: string | null }) {
  const { navigate } = useExplorer();
  const kinds = useAssetKinds({ team });
  const refs = useRef<Partial<Record<AssetKind, HTMLButtonElement | null>>>({});
  if (kinds.length === 0) return null;
  const pick = (next: AssetKind, focus = false) => {
    writeAssetKind(next);
    if (next !== kind) navigate(assetViewOf(next, team));
    if (focus) refs.current[next]?.focus();
  };
  const step = (by: number) => {
    const at = Math.max(0, kinds.indexOf(kind));
    pick(kinds[(at + by + kinds.length) % kinds.length]!, true);
  };
  return (
    <div
      role="radiogroup"
      aria-label="Kind of asset"
      data-asset-switch=""
      className="inline-flex w-full gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto dark:bg-slate-800"
    >
      {kinds.map((k) => {
        const on = k === kind;
        return (
          <button
            key={k}
            ref={(el) => void (refs.current[k] = el)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-asset-kind={k}
            onClick={() => pick(k)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1);
              else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1);
              else return;
              e.preventDefault();
            }}
            className={`relative touch-target-y inline-flex h-8 min-w-0 flex-auto cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 max-[380px]:px-2 text-[13px] transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 sm:flex-none [&_svg]:size-4 max-[380px]:[&_svg]:hidden ${
              on
                ? 'bg-white font-semibold text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <span aria-hidden className="flex shrink-0">
              {ICONS[k]()}
            </span>
            <span className="min-w-0 truncate">{ASSET_LABELS[k]}</span>
          </button>
        );
      })}
    </div>
  );
}
