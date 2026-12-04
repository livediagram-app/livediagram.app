import { AppearanceToggle } from '@/components/chrome/AppearanceToggle';
import { ToastBell } from '@liveworkspace/ui/toast';
import { BugReportControl } from '@liveworkspace/bug-report/ui';
import {
  CHROME_BTN,
  CHROME_BTN_LABELLED,
  CHROME_CLUSTER,
  CHROME_PHONE_HIDDEN_PAIR,
  ChromeLabel,
} from '@liveworkspace/workbench/components/chrome/chrome-button';
import { TourOfferButton } from '@liveworkspace/workbench/components/tour/TourOfferButton';
import { SettingsIcon, SearchGlyph } from '@/components/chrome/tab-bar-icons';
import {
  ChromeToolsMenu,
  type ChromeToolsItem,
} from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { useAutomationsToolsItem } from '@liveworkspace/automations-ui/automations-tools-item';
import { useCalendarFeedToolsItem } from '@/components/calendar-feed/calendar-feed-tools-item';
import { useEmailIntakeToolsItem } from '@/components/email-intake/email-intake-tools-item';
import { useRoadmapToolsItem } from '@/components/roadmap/roadmap-tools-item';

// The right-hand control cluster shared by the editor's bottom tab bar and
// the Explorer's bottom bar (docs/specs/007-editor/editor-app.md): search, settings, and the
// dark-mode toggle. Each callback-driven control renders only when its handler is supplied; dark-mode is
// shown unless the host withholds it. Keyboard shortcuts live in Settings' Keyboard category. Rendered as one
// cluster (CHROME_CLUSTER) that each host drops into its own bar flex row.
export function ChromeControls({
  onOpenSearch,
  onOpenSettings,
  settingsLabel = 'Settings',
  labelled = false,
  appearance = true,
}: {
  onOpenSearch?: () => void;
  onOpenSettings?: () => void;
  // The editor's settings are per-project; the Explorer's read the same
  // synced preferences. Let the host phrase the hover card.
  settingsLabel?: string;
  settingsDescription?: string;
  labelled?: boolean;
  // The Appearance control; withheld where the host sets the scheme itself (a workbench frame,
  // docs/specs/013-workspace/blueprints/workbench-embeds.md, WB15).
  appearance?: boolean;
}) {
  const BTN = labelled ? `${CHROME_BTN} ${CHROME_BTN_LABELLED}` : CHROME_BTN;
  const automations = useAutomationsToolsItem();
  const emailIntake = useEmailIntakeToolsItem();
  const calendarFeed = useCalendarFeedToolsItem();
  const roadmap = useRoadmapToolsItem();
  // Search, first in Tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md).
  const search: ChromeToolsItem | null = onOpenSearch
    ? {
        id: 'search',
        group: 'find',
        // The ellipsis: it opens outside Tools (footer-tools-menu.md "Opening a tool inside Tools").
        label: 'Search…',
        description: 'Find plans, tabs and elements.',
        icon: <SearchGlyph />,
        onSelect: () => onOpenSearch(),
      }
    : null;
  return (
    // One cluster, its controls 4px apart from `sm` up so every gap reads the same (Work Tracker 1557); a
    // phone lays them straight into the bar (`contents`), at the bar's own gap.
    <div data-chrome-controls="" className={CHROME_CLUSTER}>
      {/* The Get Started button, first in the cluster and left of Tools: the one way into a tour,
          drawn only while one is on offer (docs/specs/007-editor/editor-tour.md "Where it appears"). Leading the cluster, it comes and
          goes without moving the controls beside it. */}
      <TourOfferButton labelled={labelled} />
      {/* Tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md): the tools that work on the
          whole item, in one menu, drawn only while it holds one. */}
      <ChromeToolsMenu
        labelled={labelled}
        items={[search, automations, emailIntake, calendarFeed, roadmap]}
      />
      {onOpenSettings ? (
        <button type="button" onClick={onOpenSettings} aria-label={settingsLabel} className={BTN}>
          <SettingsIcon />
          <ChromeLabel show={labelled}>Settings</ChromeLabel>
        </button>
      ) : null}
      {/* Report a Bug (liveworkspace/docs/specs/007-community/bug-reports.md): an icon alone, kept on a phone,
          before the bell and the appearance pair. */}
      <BugReportControl app="liveplanner" className={BTN} />
      {/* The notification list (liveworkspace/docs/specs/016-notifications/toasts.md): an icon alone, right of
          Report a Bug; toasts collapse into it as they leave, and fade where they are on a phone, which has none. */}
      {/* The bell and the light / dark switch, a pair; a phone's bar leaves both out (CHROME_PHONE_HIDDEN_PAIR). */}
      <span className={CHROME_PHONE_HIDDEN_PAIR}>
        <ToastBell className={BTN} />
        {appearance ? <AppearanceToggle padded={labelled} /> : null}
      </span>
    </div>
  );
}
