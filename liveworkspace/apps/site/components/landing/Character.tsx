import type { CSSProperties } from 'react';

// A livehuddle character: a small capture of a real character in the 3D Space (Ana, cheering; taken by
// livehuddle/apps/marketing/scripts/space-captures/ from a local stack), in a rounded tile, with the name chip under it
// in their presence colour. Decorative. One lazy image per appearance, the other hidden by the `dark` class, so a page
// fetches only its own. `className` places and sizes the whole (the width sets the tile, the chip keeps its own size).
export function Character({
  name,
  colour,
  className = '',
  style,
}: {
  name?: string;
  // The presence colour, the dot in the name chip.
  colour: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none flex flex-col items-center ${className}`}
      style={style}
    >
      <span className="block aspect-[4/5] w-full overflow-hidden rounded-lg bg-slate-100 shadow-md ring-2 ring-white dark:bg-slate-800 dark:ring-slate-900">
        {(['light', 'dark'] as const).map((theme) => (
          <img
            key={theme}
            src={`/captures/character-${theme}.webp`}
            width={160}
            height={200}
            alt=""
            loading="lazy"
            decoding="async"
            className={`size-full object-cover ${theme === 'light' ? 'dark:hidden' : 'hidden dark:block'}`}
          />
        ))}
      </span>
      {name ? (
        <span className="mt-1 flex items-center gap-1 rounded-full bg-white px-1.5 py-px text-[9px] leading-tight font-semibold whitespace-nowrap text-slate-700 shadow-sm ring-1 ring-slate-200 sm:text-[10px] dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700">
          <span className="size-1.5 rounded-full" style={{ backgroundColor: colour }} />
          <span className="text-optical-line">{name}</span>
        </span>
      ) : null}
    </span>
  );
}
