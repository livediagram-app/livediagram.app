// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SettingsCategory, SettingsRequest, SettingsUiKit } from '@liveworkspace/settings-ui';

// Settings > Notifications > Phone in every editor (liveworkspace/docs/specs/003-accounts/push.md "Settings"): the
// real shared panel, framed by the editor's dialog, shows the Phone section to a signed-in account, over this
// editor's bearer door, and none to a guest. Each editor binds this one dialog, so this holds for all six.

const auth = vi.hoisted(() => ({
  user: null as null | Record<string, string | undefined>,
}));
vi.mock('../providers/deferred-auth', () => ({ useDeferredAuth: () => auth }));

const { EditorSettingsDialog } = await import('./EditorSettingsDialog');

const KIT: SettingsUiKit = {
  Glyph: ({ size = 16, units = 16, className, children }) => (
    <svg width={size} height={size} viewBox={`0 0 ${units} ${units}`} className={className}>
      {children}
    </svg>
  ),
  SearchInput: ({ value, onChange, placeholder, ariaLabel }) => (
    <input
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
  CloseButton: ({ onClick }) => (
    <button type="button" aria-label="Close" onClick={onClick}>
      x
    </button>
  ),
  NoMatches: ({ query }) => <p>No settings match {query}</p>,
};

const EDITOR = {
  id: 'editor',
  label: 'Editor',
  icon: null,
  rows: [],
} as unknown as SettingsCategory;

function open(accountId: string | null) {
  const paths: string[] = [];
  const request = (async (path: string) => {
    paths.push(path);
    return { ok: true, data: path.startsWith('/push/devices') ? [] : { all: {}, app: {} } };
  }) as SettingsRequest;
  render(
    <EditorSettingsDialog<readonly SettingsCategory[], object>
      binding={{
        app: { id: 'livedocuments.app', name: 'livedocuments' },
        kit: KIT,
        request,
        accountPanels: { renderTokens: () => null },
        // A deployment without Drive: no Cloud Sync section.
        cloudSyncHost: () =>
          ({ client: { config: async () => ({ ok: true, data: { enabled: false } }) } }) as never,
        renderLogo: () => null,
        model: (categories) => categories,
        memoryKey: 'test:settings-view:v1',
        noun: 'document',
        onCategoryOpened: () => {},
      }}
      settings={{}}
      onChange={() => {}}
      onClose={() => {}}
      accountId={accountId}
      workbench={false}
      emailEnabled
      categories={[EDITOR]}
    />,
  );
  return { paths };
}

const rail = () => screen.getByRole('navigation', { name: 'Settings categories' });
const pane = () => document.querySelector<HTMLElement>('[data-settings-pane]')!;

afterEach(() => {
  cleanup();
  auth.user = null;
});

describe('EditorSettingsDialog Phone section', () => {
  it('shows a signed-in account Notifications > Phone, read over the editor’s own door', async () => {
    auth.user = { fullName: 'Ada Lovelace', email: 'ada@example.com' };
    const { paths } = open('user_1');
    // The account's categories arrive with the panel's lazy chunk, which draws the rail again.
    const notifications = await waitFor(
      () => within(rail()).getByRole('button', { name: /^Notifications/ }),
      { timeout: 4000 },
    );
    fireEvent.click(notifications);
    expect(await within(pane()).findByText('Phone Notifications')).toBeTruthy();
    expect(pane().querySelector('[data-phone-notifications]')).not.toBeNull();
    expect(paths).toContain('/push/devices');
  });

  it('shows a guest no Notifications and no Phone section', () => {
    open(null);
    expect(within(rail()).queryByRole('button', { name: /^Notifications/ })).toBeNull();
    expect(screen.queryByText('Phone Notifications')).toBeNull();
    expect(document.querySelector('[data-phone-notifications]')).toBeNull();
  });
});
