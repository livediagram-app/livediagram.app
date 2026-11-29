import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FeatureScene, type FeatureSceneKey } from './FeatureScene';

// docs/specs/019-marketing/marketing-site.md "Feature scenes": each beat shows a real capture of the Space in a
// browser window, fetched only in the appearance in use and only when near the screen.
describe('FeatureScene', () => {
  it.each(['space', 'hall', 'office'] as FeatureSceneKey[])(
    'shows the %s capture in a window, lazily, in both appearances',
    (scene) => {
      const markup = renderToStaticMarkup(<FeatureScene scene={scene} />);
      expect(markup).toContain('livehuddle.app');
      expect(markup).not.toContain('<script');
      const imgs = [...markup.matchAll(/<img [^>]*>/g)].map((m) => m[0]);
      expect(imgs).toHaveLength(2);
      expect(imgs[0]).toContain(`src="/captures/${scene}-light.webp"`);
      expect(imgs[1]).toContain(`src="/captures/${scene}-dark.webp"`);
      for (const img of imgs) {
        expect(img).toContain('loading="lazy"');
        expect(img).toMatch(/width="\d+" height="\d+"/);
        expect(img).toMatch(/alt="[^"]{20,}"/);
      }
    },
  );
});
