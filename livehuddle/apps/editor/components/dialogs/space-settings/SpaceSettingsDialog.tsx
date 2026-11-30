'use client';

// Space Settings (docs/specs/011-theme/space-settings.md; blueprint: docs/specs/011-theme/blueprints/space-settings.md):
// one screen for a tab's Floor, Weather and Night & Day, a section at a time under a row of three tiles, in a body of
// one steady height. Every change applies at once to this tab only; Copy to All Tabs gives the others the same.
// On a desktop it is a popover hanging from the cluster's Space Settings button, the Space in full view beside it; on
// a phone a drawer (the owner, 2026-11-30). With no button to hang from (the tab menu's row in Walk), a centred modal.
// It reads no editor context (SpaceSettingsHost wires it), and is only ever mounted for an Editor.
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { tabTimeOfDayOf, tabWeatherOf, type Tab, type TabWeather } from '@livehuddle/document';
import { HoverCard } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { PopoverOrSheet } from '@liveworkspace/workbench/components/primitives/PopoverOrSheet';
import { FloorGrid, type FloorChoice } from './FloorGrid';
import { NightDaySection } from './NightDaySection';
import { WeatherSection } from './WeatherSection';
import { spaceSettingsHeroArt } from './SpaceSettingsHeroArt';
import {
  CopyAllIcon,
  FloorGlyph,
  NightDaySectionIcon,
  WeatherSectionIcon,
} from './space-settings-glyphs';

export type SpaceSettingsSection = 'floor' | 'weather' | 'nightDay';

const SECTIONS: readonly {
  id: SpaceSettingsSection;
  label: string;
  line: string;
  icon: ReactNode;
}[] = [
  {
    id: 'floor',
    label: 'Floor',
    line: 'What this tab stands on, in Edit and in Walk.',
    icon: <FloorGlyph />,
  },
  {
    id: 'weather',
    label: 'Weather',
    line: 'The sky over this tab in the 3D view. Rain and snow never fall inside a room.',
    icon: <WeatherSectionIcon />,
  },
  {
    id: 'nightDay',
    label: 'Night & Day',
    line: 'Follow the clock, or hold this tab at one time of day.',
    icon: <NightDaySectionIcon />,
  },
];

export type SpaceSettingsDialogProps = {
  // The open tab, read live: a peer's change moves the ring or the slider while the screen is up.
  tab: Tab;
  // The floor the tab wears as this viewer's canvas draws it (its theme's when unset); null for a seasonal motif.
  floor: FloorChoice | null;
  // How many tabs the Space has: Copy to All Tabs is greyed with one.
  tabCount: number;
  // The tab's canvas colour as this viewer sees it, for the floor tiles' half.
  canvasColour: string;
  // This viewer's Always Daylight (Settings > Appearance).
  alwaysDaylight: boolean;
  // Copy to All Tabs is loading the tabs.
  copying: boolean;
  onSetFloor: (floor: FloorChoice) => void;
  onSetWeather: (weather: TabWeather | null) => void;
  onSetDayNightCycle: (on: boolean) => void;
  onSetTimeOfDay: (hour: number) => void;
  onCopyToAllTabs: () => void;
  onClose: () => void;
  // The section shown first; Floor unless a test says otherwise.
  initialSection?: SpaceSettingsSection;
  // The cluster's Space Settings button, to hang the popover from; none opens it as a centred modal.
  anchor?: HTMLElement | null;
};

export function SpaceSettingsDialog({
  tab,
  floor,
  tabCount,
  canvasColour,
  alwaysDaylight,
  copying,
  onSetFloor,
  onSetWeather,
  onSetDayNightCycle,
  onSetTimeOfDay,
  onCopyToAllTabs,
  onClose,
  initialSection = 'floor',
  anchor = null,
}: SpaceSettingsDialogProps) {
  const titleId = useId();
  const baseId = useId();
  const [section, setSection] = useState<SpaceSettingsSection>(initialSection);
  const shown = SECTIONS.find((s) => s.id === section)!;
  const tabName = tab.name.trim() || 'this tab';
  const canCopy = tabCount > 1 && !copying;

  // Arrow keys move between the three section tiles, as a tab list does.
  const onTabsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = SECTIONS.findIndex((s) => s.id === section);
    const next = SECTIONS[(i + step + SECTIONS.length) % SECTIONS.length]!;
    setSection(next.id);
    document.getElementById(`${baseId}-tab-${next.id}`)?.focus();
  };

  const content = (
    <>
      <div
        role="tablist"
        aria-label="Space Settings sections"
        onKeyDown={onTabsKey}
        className="grid grid-cols-3 gap-2 px-4 pt-4 sm:gap-3 sm:px-5"
      >
        {SECTIONS.map((s) => {
          const selected = s.id === section;
          return (
            <button
              key={s.id}
              id={`${baseId}-tab-${s.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-panel`}
              tabIndex={selected ? 0 : -1}
              data-space-settings-section={s.id}
              onClick={() => setSection(s.id)}
              className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:flex-row sm:justify-center sm:gap-2 ${
                selected
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/10 dark:text-brand-200'
                  : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800/60'
              }`}
            >
              <span aria-hidden>{s.icon}</span>
              {s.label}
            </button>
          );
        })}
      </div>
      <div
        id={`${baseId}-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${section}`}
        className="h-[min(26rem,60vh)] overflow-y-auto px-4 py-4 sm:px-5"
      >
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">{shown.line}</p>
        {section === 'floor' ? (
          <FloorGrid current={floor} canvasColour={canvasColour} onPick={onSetFloor} />
        ) : section === 'weather' ? (
          <WeatherSection current={tabWeatherOf(tab)} onPick={onSetWeather} />
        ) : (
          <NightDaySection
            timeOfDay={tabTimeOfDayOf(tab)}
            alwaysDaylight={alwaysDaylight}
            onSetCycle={onSetDayNightCycle}
            onSetTimeOfDay={onSetTimeOfDay}
          />
        )}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:px-5 dark:border-slate-700">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Changes apply to this tab only.
        </p>
        <HoverCard
          title="Copy to All Tabs"
          description="Give every tab of this Space this tab's floor, weather and night and day. One undo puts them back."
        >
          <button
            type="button"
            onClick={onCopyToAllTabs}
            disabled={!canCopy}
            aria-busy={copying || undefined}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <CopyAllIcon />
            Copy to All Tabs
          </button>
        </HoverCard>
      </div>
    </>
  );
  const hero = (
    <HeroDialogHeader
      art={spaceSettingsHeroArt}
      titleId={titleId}
      title="Space Settings"
      subtitle={`For ${tabName} only. Copy them to every tab of the Space below.`}
      onClose={onClose}
    />
  );
  if (anchor)
    return (
      <PopoverOrSheet
        anchor={anchor}
        name="Space Settings"
        width={600}
        align="end"
        onClose={onClose}
      >
        {(sheet) => (
          <div
            role="group"
            aria-labelledby={titleId}
            className={`flex min-h-0 flex-col ${sheet ? '' : 'max-h-[min(44rem,calc(100vh-7rem))]'}`}
          >
            {sheet ? (
              hero
            ) : (
              <div className="px-4 pt-4 sm:px-5">
                <h2
                  id={titleId}
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Space Settings
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  For {tabName} only. Copy them to every tab of the Space below.
                </p>
              </div>
            )}
            {content}
          </div>
        )}
      </PopoverOrSheet>
    );
  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size="3xl"
      // The Space stays in view on a desktop, so each change is seen as it is made; a phone gets a bottom sheet.
      backdrop="desktop-light"
      phoneSheet
    >
      {hero}
      {content}
    </Dialog>
  );
}
