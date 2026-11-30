import { describe, expect, it } from 'vitest';
import { LIVE_EMBED_APPS } from '@liveworkspace/element-model/live-item';
import { chooserHints } from './chooser-hints';

describe('chooserHints', () => {
  it("names a one-app board's own app, never another's", () => {
    expect(chooserHints(['livediagram'], 'canvas')).toEqual({
      linkExample: 'https://www.livediagram.app/document/shared?s=…',
      searchHint: 'Find a canvas',
    });
    expect(chooserHints(['livedesign'], 'design').linkExample).toBe(
      'https://www.livedesign.app/design/shared?s=…',
    );
  });

  it('keeps the general words for a host offering every app', () => {
    expect(chooserHints(LIVE_EMBED_APPS, 'file')).toEqual({
      linkExample: 'https://www.liveplanner.app/project/shared?s=…',
      searchHint: 'Find a file in any app',
    });
  });
});
