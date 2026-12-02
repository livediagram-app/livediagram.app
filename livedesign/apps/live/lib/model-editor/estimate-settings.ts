// The print estimate's settings (docs/specs/032-model/model-pages.md "The print estimate"): each person's own, kept
// in this browser: the infill, what a kilogram of filament costs, and the currency it is in.
import { useSyncExternalStore } from 'react';
import { DEFAULT_ESTIMATE } from '@livedesign/model-engine/export';

export const ESTIMATE_CURRENCIES = [
  'GBP',
  'USD',
  'EUR',
  'CAD',
  'AUD',
  'NZD',
  'JPY',
  'CHF',
  'SEK',
] as const;
export type EstimateCurrency = (typeof ESTIMATE_CURRENCIES)[number];
export type EstimatePrefs = { infill: number; pricePerKg: number; currency: EstimateCurrency };

const KEY = 'livedesign:model-estimate';
const listeners = new Set<() => void>();

// The currency the browser's region most likely uses.
function localCurrency(): EstimateCurrency {
  const region = (typeof navigator === 'undefined' ? '' : navigator.language)
    .split('-')[1]
    ?.toUpperCase();
  const by: Record<string, EstimateCurrency> = {
    GB: 'GBP',
    US: 'USD',
    CA: 'CAD',
    AU: 'AUD',
    NZ: 'NZD',
    JP: 'JPY',
    CH: 'CHF',
    SE: 'SEK',
  };
  if (region && by[region]) return by[region];
  const euro = ['DE', 'FR', 'ES', 'IT', 'NL', 'IE', 'BE', 'AT', 'PT', 'FI', 'GR'];
  return region && euro.includes(region) ? 'EUR' : 'USD';
}

let cached: EstimatePrefs | null = null;
function read(): EstimatePrefs {
  if (cached) return cached;
  const base: EstimatePrefs = { ...DEFAULT_ESTIMATE, currency: localCurrency() };
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<EstimatePrefs> | null;
    cached = {
      infill:
        typeof v?.infill === 'number' && v.infill >= 0 && v.infill <= 1 ? v.infill : base.infill,
      pricePerKg:
        typeof v?.pricePerKg === 'number' && v.pricePerKg >= 0 && v.pricePerKg < 100_000
          ? v.pricePerKg
          : base.pricePerKg,
      currency: ESTIMATE_CURRENCIES.includes(v?.currency as EstimateCurrency)
        ? (v!.currency as EstimateCurrency)
        : base.currency,
    };
  } catch {
    cached = base;
  }
  return cached;
}

export function setEstimatePrefs(next: Partial<EstimatePrefs>): void {
  cached = { ...read(), ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(cached));
  } catch {
    // Private mode: kept for this visit.
  }
  for (const fn of listeners) fn();
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

const SERVER: EstimatePrefs = { ...DEFAULT_ESTIMATE, currency: 'USD' };
export const useEstimatePrefs = (): EstimatePrefs =>
  useSyncExternalStore(subscribe, read, () => SERVER);
