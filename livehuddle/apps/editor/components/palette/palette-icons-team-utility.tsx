import { Glyph } from '@livehuddle/ui';

// The team utility pieces (docs/specs/009-elements/team-pieces.md "Focus Light", "Plan Board"): line glyphs in the
// palette's 24-unit style, beside the team pieces'.

type IconSizeProps = { size?: number };

export function FocusLightIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <path d="M6.5 14.5C6.5 9 9 5.5 12 5.5S17.5 9 17.5 14.5Z" />
      <path d="M12 14.5v3.5M7 21h10M8.5 21c0-1.7 1.6-3 3.5-3s3.5 1.3 3.5 3" />
      <path d="M4 7.5 2.5 6.5M20 7.5l1.5-1M12 3V1.8" />
    </Glyph>
  );
}

export function PlanBoardIcon({ size = 14 }: IconSizeProps = {}) {
  return (
    <Glyph size={size} units={24}>
      <rect x="2.5" y="3.5" width="19" height="14" rx="1.5" />
      <path d="M2.5 7h19M8.8 7v10.5M15.2 7v10.5" />
      <path d="M4.5 9.5h2.5M11 9.5h2M17.2 9.5h2.3M4.5 12h2.5M11 12h2" />
      <path d="M8 20.5h8" />
    </Glyph>
  );
}
