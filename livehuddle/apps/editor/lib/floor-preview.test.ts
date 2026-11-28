import { describe, expect, it } from 'vitest';
import { FLOOR_PATTERNS } from '@livehuddle/document';
import { SPACE_3D_TILT_DEG } from '@/lib/space-3d/space-3d-camera';
import { floorChoiceOf, floorPickChanges, floorPreviewStyle } from './floor-preview';

// The Floor picker's previews and picks (docs/specs/011-theme/blueprints/floor-picker.md "Testing").
describe('floorPreviewStyle', () => {
  it('draws None as the canvas colour alone', () => {
    expect(floorPreviewStyle('blank', false)).toBeNull();
  });

  it('tilts every floor at the 3D camera tilt, over its own tile', () => {
    for (const floor of FLOOR_PATTERNS) {
      const style = floorPreviewStyle(floor, false)!;
      expect(style.transform).toContain(`rotateX(${SPACE_3D_TILT_DEG}deg)`);
      expect(String(style.backgroundImage)).toContain('data:image/svg+xml');
    }
  });

  it('builds each floor and half once', () => {
    expect(floorPreviewStyle('grass', true)).toBe(floorPreviewStyle('grass', true));
    expect(floorPreviewStyle('grass', true)).not.toBe(floorPreviewStyle('grass', false));
  });
});

describe('floorPickChanges', () => {
  it('commits nothing for the floor already worn', () => {
    expect(floorPickChanges('wood', 'wood')).toBe(false);
    expect(floorPickChanges('wood', 'grass')).toBe(true);
    expect(floorPickChanges(null, 'blank')).toBe(true);
  });
});

describe('floorChoiceOf', () => {
  it('reads a floor, None, a retired pattern and a seasonal motif', () => {
    expect(floorChoiceOf('grass')).toBe('grass');
    expect(floorChoiceOf('blank')).toBe('blank');
    expect(floorChoiceOf('lines')).toBe('wood');
    expect(floorChoiceOf(undefined)).toBe('carpet-tiles');
    expect(floorChoiceOf('snowflakes')).toBeNull();
  });
});
