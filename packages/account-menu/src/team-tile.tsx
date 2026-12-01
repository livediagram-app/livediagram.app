// A team's tile: its initials on its own colour (initials.ts), the mark a team wears beside its name wherever a list
// of teams is drawn (Settings' Your Teams, the pricing page's Choose a Team). Decorative: the name beside it is read.
import type { CSSProperties } from 'react';
import { avatarFill, initials } from './initials';

export function TeamTile({ name, className = 'size-8' }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ '--team-tile': avatarFill(name) } as CSSProperties}
      className={`flex shrink-0 items-center justify-center rounded-[9px] bg-(--team-tile) text-xs font-bold text-white ${className}`}
    >
      {initials(name)}
    </span>
  );
}
