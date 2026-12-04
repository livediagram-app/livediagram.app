// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelSearchPanel, searchModelTiles } from './ModelSearchPanel';
import { modelView } from './model-view-test-utils';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

afterEach(() => {
  cleanup();
  modelUi.reset();
});

// docs/specs/032-model/model-pages.md "The 3D tools".
describe('Search on a model tab', () => {
  it('finds 3D parts alone, names before descriptions and categories', () => {
    expect(searchModelTiles('hook')[0]!.tile.label).toBe('Wall Hook');
    expect(searchModelTiles('storage').some((h) => h.tile.label === 'Open Box')).toBe(true);
    // A board element type is not a 3D part.
    expect(searchModelTiles('sticky note')).toEqual([]);
  });

  it('adds the best match on Enter and closes', () => {
    const v = modelView([]);
    const close = vi.fn();
    render(<ModelSearchPanel model={v.view} close={close} />);
    const field = screen.getByLabelText('Search 3D parts');
    fireEvent.change(field, { target: { value: 'cylinder' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(v.box.model.parts[0]!.shape).toBe('cylinder');
    expect(close).toHaveBeenCalled();
  });
});
