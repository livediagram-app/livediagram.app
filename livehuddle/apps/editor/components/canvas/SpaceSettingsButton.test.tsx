// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { bindWorkbench } from '@/lib/workbench-bindings';
import { SpaceSettingsButton, spaceSettingsButtonShown } from './SpaceSettingsButton';

// The Space Settings button (docs/specs/011-theme/blueprints/space-settings.md "Testing"): an Editor's, in Edit only.
beforeAll(() => bindWorkbench());
afterEach(cleanup);

describe('spaceSettingsButtonShown', () => {
  const open = () => {};
  it('shows for an Editor in Edit', () => {
    expect(
      spaceSettingsButtonShown({ onOpenSpaceSettings: open, chromeAway: false, walking: false }),
    ).toBe(true);
  });
  it('hides for a Participant or a Viewer (no handler)', () => {
    expect(
      spaceSettingsButtonShown({
        onOpenSpaceSettings: undefined,
        chromeAway: false,
        walking: false,
      }),
    ).toBe(false);
  });
  it('hides while walking and with the chrome away', () => {
    expect(
      spaceSettingsButtonShown({ onOpenSpaceSettings: open, chromeAway: false, walking: true }),
    ).toBe(false);
    expect(
      spaceSettingsButtonShown({ onOpenSpaceSettings: open, chromeAway: true, walking: false }),
    ).toBe(false);
  });
});

describe('SpaceSettingsButton', () => {
  it('opens Space Settings and reads pressed while it is up', () => {
    const onOpen = vi.fn();
    const { rerender } = render(<SpaceSettingsButton open={false} onOpen={onOpen} />);
    const button = screen.getByRole('button', { name: 'Space Settings' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledTimes(1);
    rerender(<SpaceSettingsButton open onOpen={onOpen} />);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });
});
