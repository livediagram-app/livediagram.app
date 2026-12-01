import { describe, expect, it } from 'vitest';
import { withSniffedImageType } from './image-file-type';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52];
const file = (bytes: number[], type: string) =>
  new File([new Uint8Array(bytes)], 'Screenshot', { type });

describe('withSniffedImageType', () => {
  it('labels a real picture with no type, or a generic one, by its bytes', async () => {
    for (const type of ['application/octet-stream', '']) {
      expect((await withSniffedImageType(file(PNG, type), 100)).type).toBe('image/png');
    }
  });

  it('keeps an accepted type, bytes that are no picture, and a file too large or empty', async () => {
    const jpeg = file(PNG, 'image/jpeg');
    expect(await withSniffedImageType(jpeg, 100)).toBe(jpeg);
    const svg = file([0x3c, 0x73, 0x76, 0x67, 0x20, 0, 0, 0, 0, 0, 0, 0, 0], 'text/plain');
    expect((await withSniffedImageType(svg, 100)).type).toBe('text/plain');
    const big = file(PNG, '');
    expect((await withSniffedImageType(big, 4)).type).toBe('');
    expect((await withSniffedImageType(file([], ''), 100)).type).toBe('');
  });
});
