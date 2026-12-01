// Choose a Team's hero art (liveworkspace/docs/specs/019-subscription/subscription.md "The pricing page";
// liveworkspace/docs/specs/004-index/dialog-hero-header.md "Team Upgrade"): the team dialogs' drawing (team.tsx), people
// gathered and one welcomed in, the newcomer's badge a chevron up rather than a plus: the team going up a tier.
import type { HeroArt } from '@liveworkspace/ui/dialog-hero';
import { teamHeroArt, teamPieces } from '@liveworkspace/ui/dialog-hero-art/team';

// A chevron up, small, on the newcomer's badge at (38.5, 8).
const UP_BADGE = (
  <path
    d="M36.6 9.1l1.9-1.9 1.9 1.9"
    fill="none"
    stroke="var(--hero-plate)"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);

export const pricingTeamHeroArt: HeroArt = {
  name: 'pricing-team',
  glyph: teamHeroArt.glyph,
  texture: teamHeroArt.texture,
  pieces: teamPieces(UP_BADGE),
};
