import type { CSSProperties } from 'react';

// A livehuddle character: a small capture of a real character in the 3D Space (Ana, cheering, head and shoulders;
// taken by livehuddle/apps/marketing/scripts/space-captures/ from a local stack), in a square tile ringed in their
// presence colour, with their name tag under it as the hub's cursors wear theirs (a pill in that colour). Decorative. One lazy image per appearance, the other hidden by the `dark` class, so a page
// fetches only its own. `className` places and sizes the whole (the width sets the tile, the chip keeps its own size).
export function Character({
  name,
  colour,
  className = '',
  style,
}: {
  name?: string;
  // The presence colour: the tile's ring and the name tag.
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
      <span
        className="block aspect-square w-full overflow-hidden rounded-lg bg-slate-100 shadow-lg ring-2 dark:bg-slate-800"
        style={{ '--tw-ring-color': colour } as CSSProperties}
      >
        {(['light', 'dark'] as const).map((theme) => (
          <img
            key={theme}
            src={`/captures/character-${theme}.webp`}
            width={160}
            height={160}
            alt=""
            loading="lazy"
            decoding="async"
            className={`size-full object-cover ${theme === 'light' ? 'dark:hidden' : 'hidden dark:block'}`}
          />
        ))}
      </span>
      {name ? (
        <span
          className="mt-1 rounded-md px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap text-white shadow-sm"
          style={{ backgroundColor: colour }}
        >
          {name}
        </span>
      ) : null}
    </span>
  );
}
