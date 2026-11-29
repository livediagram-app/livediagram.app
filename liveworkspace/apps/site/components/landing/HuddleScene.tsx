// livehuddle's work (liveworkspace/docs/specs/010-site/site.md "The front door"): the Team Pod at the stand-up as
// livehuddle draws it, a real capture of the 3D Space (taken by livehuddle/apps/marketing/scripts/space-captures/ from
// a local stack), under the app window's own bar. One lazy image per appearance, the other hidden by the `dark` class,
// so a page fetches only its own; its size is set, so it never shifts the layout. Decorative: the window is aria-hidden.
export function HuddleScene() {
  return (
    <div className="relative aspect-[16/10] bg-slate-100 dark:bg-slate-900">
      {(['light', 'dark'] as const).map((theme) => (
        <img
          key={theme}
          src={`/captures/huddle-${theme}.webp`}
          width={1280}
          height={800}
          alt=""
          loading="lazy"
          decoding="async"
          className={`absolute inset-0 size-full object-cover ${theme === 'light' ? 'dark:hidden' : 'hidden dark:block'}`}
        />
      ))}
    </div>
  );
}
