// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HeroBand } from '@liveworkspace/ui/dialog-hero';
import { spaceSettingsHeroArt } from './SpaceSettingsHeroArt';

// Space Settings' art keeps the shared art rules (liveworkspace/docs/specs/004-index/dialog-hero-header.md "Art").
const source = readFileSync(join(import.meta.dirname, 'SpaceSettingsHeroArt.tsx'), 'utf8');

describe('spaceSettingsHeroArt', () => {
  it('is named space-settings and paints only in the tokens, with no filter', () => {
    expect(spaceSettingsHeroArt.name).toBe('space-settings');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/\b(rgb|hsl|oklch)\(/);
    expect(source).not.toMatch(/\bfilter\b|blur\(|drop-shadow/);
  });

  it('moves once, where motion is welcome, a few times over, and hides from assistive tech', () => {
    const { container } = render(<HeroBand art={spaceSettingsHeroArt} />);
    const moving = [...container.querySelectorAll('[class*="animate-"]')];
    expect(moving).toHaveLength(1);
    expect(String(moving[0]!.getAttribute('class'))).toMatch(/motion-safe:animate-/);
    for (const svg of container.querySelectorAll('[data-dialog-hero-art] > svg'))
      expect(svg.getAttribute('aria-hidden')).toBe('true');
  });
});
