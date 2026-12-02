// The print estimate's settings (docs/specs/032-model/model-pages.md "The print estimate"): each person's own, kept
// in this browser: the material (PLA Basic first), the infill, what a kilogram of filament costs, and the currency it
// is in. The materials' list prices are Bambu Lab UK's, in pounds: in GBP, picking a material sets its price; in
// another currency the price is the person's own.
import { useSyncExternalStore } from 'react';
import { DEFAULT_ESTIMATE, materialOf, PRINT_MATERIALS } from '@livedesign/model-engine/export';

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
export type EstimatePrefs = {
  material: string;
  infill: number;
  pricePerKg: number;
  currency: EstimateCurrency;
  // The material's density, g/cm³: read from it, never stored.
  density: number;
};

// A price a kilogram for a currency the list prices are not in, until the person sets their own.
const OWN_PRICE = 20;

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
  let v: Partial<EstimatePrefs> | null = null;
  try {
    v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<EstimatePrefs> | null;
  } catch {
    // Unreadable: the defaults.
  }
  const currency = ESTIMATE_CURRENCIES.includes(v?.currency as EstimateCurrency)
    ? (v!.currency as EstimateCurrency)
    : localCurrency();
  const material = materialOf(v?.material);
  cached = {
    material: material.id,
    density: material.density,
    infill:
      typeof v?.infill === 'number' && v.infill >= 0 && v.infill <= 1
        ? v.infill
        : DEFAULT_ESTIMATE.infill,
    pricePerKg:
      typeof v?.pricePerKg === 'number' && v.pricePerKg >= 0 && v.pricePerKg < 100_000
        ? v.pricePerKg
        : currency === 'GBP'
          ? material.gbpPerKg
          : OWN_PRICE,
    currency,
  };
  return cached;
}

/** A change to the settings. A material picked, or a switch to pounds, takes the material's list price. */
export function setEstimatePrefs(next: Partial<Omit<EstimatePrefs, 'density'>>): void {
  const was = read();
  const material = materialOf(next.material ?? was.material);
  const currency = next.currency ?? was.currency;
  const listed =
    currency === 'GBP' &&
    next.pricePerKg === undefined &&
    (next.material !== undefined || (next.currency === 'GBP' && was.currency !== 'GBP'));
  cached = {
    ...was,
    ...next,
    material: material.id,
    density: material.density,
    ...(listed ? { pricePerKg: material.gbpPerKg } : {}),
  };
  try {
    const { density: _d, ...kept } = cached;
    void _d;
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Private mode: kept for this visit.
  }
  for (const fn of listeners) fn();
}

/** For tests: forget what was read. */
export function resetEstimatePrefs(): void {
  cached = null;
}

export { PRINT_MATERIALS };

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

const SERVER: EstimatePrefs = {
  material: 'pla-basic',
  infill: DEFAULT_ESTIMATE.infill,
  pricePerKg: DEFAULT_ESTIMATE.pricePerKg,
  density: DEFAULT_ESTIMATE.density!,
  currency: 'GBP',
};
export const useEstimatePrefs = (): EstimatePrefs =>
  useSyncExternalStore(subscribe, read, () => SERVER);
