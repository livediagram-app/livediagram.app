'use client';

import type { CommunityAuthor } from '@liveworkspace/community';
import { IDENTITY_FILL, identityVars } from '../identity-fill';
import { GlyphDisc, HoverCard } from '@liveworkspace/ui';

// The one initial shown for an author (docs/specs/025-community/community.md).
export function communityAuthorInitial(name: string): string {
  const first = name.trim().charAt(0);
  return first ? first.toUpperCase() : '?';
}

// Who shared a Community post: their initial on a disc in their own colour, and their display name
// ("Anonymous" for an anonymous post). Never an id. Shared by the Community app, the editor and the landing
// page so an author looks the same everywhere. A post's `author.picture` is not drawn: liveworkspace accounts
// have no profile pictures.
export function CommunityAuthorBadge({
  author,
  size = 22,
  showName = true,
  className = '',
}: {
  author: CommunityAuthor;
  size?: number;
  showName?: boolean;
  className?: string;
}) {
  return (
    <span className={`flex min-w-0 items-center gap-2 ${className}`}>
      <GlyphDisc
        size={size}
        aria-hidden
        // The author's colour, deepened in dark mode so the white initial stays readable.
        className={`${IDENTITY_FILL} font-semibold text-white ring-2 ring-white dark:ring-slate-900`}
        style={{ ...identityVars(author.color), fontSize: Math.round(size * 0.48) }}
      >
        {communityAuthorInitial(author.name)}
      </GlyphDisc>
      {showName ? <span className="truncate">{author.name}</span> : null}
      {showName && author.team ? <CommunityTeamMark /> : null}
    </span>
  );
}

// The Team mark (liveworkspace/docs/specs/007-community/community.md "The Team mark"): after the name of someone who
// builds the apps, so a reader never mistakes the team's post for a stranger's. Violet, the Team hue.
export function CommunityTeamMark() {
  return (
    <HoverCard title="Team" description="Builds the apps.">
      <span className="inline-flex h-[18px] shrink-0 items-center rounded-full bg-violet-100 px-1.5 text-[11px] font-semibold leading-none text-violet-700 dark:bg-violet-500/20 dark:text-violet-200">
        Team
      </span>
    </HoverCard>
  );
}
