import { describe, expect, it, vi } from 'vitest';
import { settleRuleCount } from './tier';

// settleRuleCount (liveworkspace/docs/specs/019-subscription/subscription.md "Meters": "Counts heal"): the room's rule
// count told again through its tier's settle, never thrown.
describe('settleRuleCount', () => {
  it('tells the item’s rule count through the tier', async () => {
    const settle = vi.fn(async () => undefined);
    await settleRuleCount({ on: true, settle }, 'plan_1', { count: () => 4 });
    expect(settle).toHaveBeenCalledWith('plan_1', { rules: 4 });
  });

  it('asks nothing with Pro off, without a tier, or before the item has an id', async () => {
    const settle = vi.fn(async () => undefined);
    await settleRuleCount({ on: false, settle }, 'plan_1', { count: () => 4 });
    await settleRuleCount(null, 'plan_1', { count: () => 4 });
    await settleRuleCount({ on: true, settle }, null, { count: () => 4 });
    expect(settle).not.toHaveBeenCalled();
  });

  it('never throws: a store with no rules table, or a tier that fails, is logged', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const settle = vi.fn(async () => {
      throw new Error('down');
    });
    await settleRuleCount({ on: true, settle }, 'plan_1', { count: () => 1 });
    await settleRuleCount({ on: true, settle: vi.fn() }, 'plan_1', {
      count: () => {
        throw new Error('no such table');
      },
    });
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
