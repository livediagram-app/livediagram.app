import { describe, expect, it } from 'vitest';
import type { Tab } from '@livehuddle/document';
import { dataUrlToFile, isDataImageId, rewriteImageIds, tabImageIds } from './offline-images';

// 1x1 transparent PNG.
const PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function tab(elements: Tab['elements']): Tab {
  return { id: 't1', name: 'Tab 1', elements };
}

function imageEl(id: string, imageId: string | null) {
  return { id, type: 'image', x: 0, y: 0, width: 100, height: 80, imageId } as Tab['elements'][0];
}

describe('isDataImageId', () => {
  it('matches data URIs and nothing else', () => {
    expect(isDataImageId(PNG_DATA_URL)).toBe(true);
    expect(isDataImageId('img_abc123')).toBe(false);
    expect(isDataImageId(null)).toBe(false);
    expect(isDataImageId(undefined)).toBe(false);
  });
});

describe('rewriteImageIds', () => {
  it('swaps mapped ids, leaves unmapped + non-image elements alone', () => {
    const tabs = [
      tab([
        imageEl('a', 'img_1'),
        imageEl('b', 'img_2'),
        imageEl('c', null),
        {
          id: 'd',
          type: 'shape',
          shape: 'focus-button',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
        } as never,
      ]),
    ];
    const out = rewriteImageIds(tabs, new Map([['img_1', PNG_DATA_URL]]));
    const els = out[0]!.elements as { id: string; imageId?: string | null }[];
    expect(els.find((e) => e.id === 'a')!.imageId).toBe(PNG_DATA_URL);
    expect(els.find((e) => e.id === 'b')!.imageId).toBe('img_2');
    expect(els.find((e) => e.id === 'c')!.imageId).toBeNull();
    // Untouched elements keep identity (no needless re-renders / saves).
    expect(els.find((e) => e.id === 'b')).toBe(tabs[0]!.elements[1]);
  });

  it("lists each of a tab's pictures once", () => {
    expect(tabImageIds(tab([imageEl('a', 'img_1'), imageEl('b', 'img_1')]))).toEqual(['img_1']);
  });

  // A Poster's picture is a gallery id like an Image element's (docs/specs/009-elements/poster.md): left out, Take
  // Offline deleted the server copy with the picture still in the gallery, where nothing used it any more and the
  // unused-image reaper took it, and Sync left its bytes in the tab.
  it("lists and swaps a Poster's picture as an Image element's", () => {
    const poster = {
      id: 'p',
      type: 'shape',
      shape: 'poster',
      x: 0,
      y: 0,
      width: 120,
      height: 90,
      imageId: 'img_wall',
    } as Tab['elements'][0];
    const tabs = [tab([imageEl('a', 'img_1'), poster])];
    expect(tabImageIds(tabs[0]!)).toEqual(['img_1', 'img_wall']);
    const out = rewriteImageIds(tabs, new Map([['img_wall', PNG_DATA_URL]]));
    const els = out[0]!.elements as { id: string; imageId?: string | null }[];
    expect(els.find((e) => e.id === 'p')!.imageId).toBe(PNG_DATA_URL);
  });

  it('returns the input array untouched for an empty mapping', () => {
    const tabs = [tab([imageEl('a', 'img_1')])];
    expect(rewriteImageIds(tabs, new Map())).toBe(tabs);
  });
});

describe('dataUrlToFile', () => {
  it('decodes a base64 data URL into a typed File', async () => {
    const file = dataUrlToFile(PNG_DATA_URL);
    expect(file).not.toBeNull();
    expect(file!.type).toBe('image/png');
    const bytes = new Uint8Array(await file!.arrayBuffer());
    // PNG magic number survives the round trip.
    expect([...bytes.slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it('rejects non-base64 / malformed data URLs', () => {
    expect(dataUrlToFile('data:image/png,notbase64')).toBeNull();
    expect(dataUrlToFile('img_abc')).toBeNull();
    expect(dataUrlToFile('data:image/png;base64,!!!not-b64!!!')).toBeNull();
  });
});
