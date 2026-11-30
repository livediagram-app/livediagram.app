'use client';

// Mounts Space Settings (docs/specs/011-theme/space-settings.md; blueprint: docs/specs/011-theme/blueprints/
// space-settings.md) for the open tab while the tabs slice says it is up, wired to the tab setters and Copy to All
// Tabs. The tab menu's row and the cluster's button both set the one flag. Nothing for a session that may not change
// the settings: the flag drops if the role does, so the screen never outlives the right to use it.
import dynamic from 'next/dynamic';
import { useEffect, useState, type ComponentProps } from 'react';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { floorChoiceOf } from '@/lib/floor-preview';
import { DAY_HOUR, localHour } from '@/lib/real-3d/time-of-day';
import { canChangeSpaceSettings } from '@/lib/space-settings-access';
import { track } from '@/lib/telemetry';
import { resolveTabBackdrop } from '@/lib/themes';

const SpaceSettingsDialog = dynamic(
  () => import('./SpaceSettingsDialog').then((m) => m.SpaceSettingsDialog),
  { ssr: false },
);

export function SpaceSettingsHost() {
  const {
    activeTab,
    tabs,
    can,
    isReadOnly,
    userPreferences,
    spaceSettingsOpen,
    setSpaceSettingsOpen,
    setBackgroundPattern,
    setTabWeather,
    setDayNightCycle,
    setTabTimeOfDay,
    copySpaceSettingsToAllTabs,
    copyingSpaceSettings,
  } = useEditorContext();
  const { appearance } = useAppearance();
  const allowed = canChangeSpaceSettings({ level: can.level, readOnly: isReadOnly });
  const shown = spaceSettingsOpen && allowed;
  useEffect(() => {
    if (spaceSettingsOpen && !allowed) setSpaceSettingsOpen(false);
  }, [spaceSettingsOpen, allowed, setSpaceSettingsOpen]);
  useEffect(() => {
    if (shown) track('UI', 'Opened', 'SpaceSettings');
  }, [shown]);
  if (!shown) return null;
  const backdrop = resolveTabBackdrop(activeTab, appearance);
  const alwaysDaylight = userPreferences.alwaysDaylight === true;
  return (
    <AnchoredSpaceSettings
      tab={activeTab}
      floor={floorChoiceOf(backdrop.backgroundPattern)}
      tabCount={tabs.length}
      canvasColour={backdrop.backgroundColor}
      alwaysDaylight={alwaysDaylight}
      copying={copyingSpaceSettings}
      onSetFloor={setBackgroundPattern}
      onSetWeather={setTabWeather}
      // Turning the cycle off holds the tab at the hour this editor sees now, so nothing jumps.
      onSetDayNightCycle={(on) =>
        setDayNightCycle(on, alwaysDaylight ? DAY_HOUR : localHour(new Date()))
      }
      onSetTimeOfDay={setTabTimeOfDay}
      onCopyToAllTabs={() => void copySpaceSettingsToAllTabs()}
      onClose={() => setSpaceSettingsOpen(false)}
    />
  );
}

// The cluster's Space Settings button when it is up (Edit), read once as the screen opens (it mounts only then, in the
// browser), so the screen hangs from it as a popover; none (the tab menu's row in Walk) opens it as a centred modal.
const BUTTON =
  '[data-dock-button][data-tour-id="space-settings"], [data-tour-id="space-settings"] [data-dock-button]';
function AnchoredSpaceSettings(props: Omit<ComponentProps<typeof SpaceSettingsDialog>, 'anchor'>) {
  const [anchor] = useState(() => document.querySelector<HTMLElement>(BUTTON));
  return <SpaceSettingsDialog {...props} anchor={anchor} />;
}
