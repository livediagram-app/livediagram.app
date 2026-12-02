// The importer's trace lines go where the host binds them, and nowhere before (a Worker binds nothing).
import { describe, expect, it, vi } from 'vitest';
import { bindDrawioTrace, debugLog } from './trace';

describe('draw.io trace', () => {
  it('goes nowhere until bound, then to the bound logger', () => {
    const info = vi.spyOn(console, 'info');
    debugLog('[drawio-import] before');
    expect(info).not.toHaveBeenCalled();
    const sink = vi.fn();
    bindDrawioTrace(sink);
    debugLog('[drawio-import] page', { index: 1 }, 'more');
    expect(sink).toHaveBeenCalledWith('[drawio-import] page', { index: 1 }, 'more');
    info.mockRestore();
  });
});
