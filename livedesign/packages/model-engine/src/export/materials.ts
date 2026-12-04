// The materials the print estimate offers (docs/specs/032-model/model-pages.md "The print estimate"): Bambu Lab's own
// filaments, each at its list price (MSRP, not a sale or bulk price) on Bambu Lab's UK store, per kilogram, read on
// 2 December 2026, and its density from Bambu Studio's own filament profiles. A spool sold by the half kilogram
// (PAHT-CF, Support for PLA) is doubled to its price a kilogram. Prices move: read them again when they do.
export type PrintMaterial = {
  id: string;
  name: string;
  // g/cm³.
  density: number;
  // GBP a kilogram, list price.
  gbpPerKg: number;
};

export const PRICES_READ = '2 December 2026';

export const PRINT_MATERIALS: readonly PrintMaterial[] = [
  { id: 'pla-basic', name: 'PLA Basic', density: 1.26, gbpPerKg: 13.99 },
  { id: 'pla-matte', name: 'PLA Matte', density: 1.32, gbpPerKg: 13.99 },
  { id: 'pla-silk', name: 'PLA Silk+', density: 1.27, gbpPerKg: 13.99 },
  { id: 'petg-basic', name: 'PETG Basic', density: 1.25, gbpPerKg: 12.99 },
  { id: 'abs', name: 'ABS', density: 1.04, gbpPerKg: 13.99 },
  { id: 'asa', name: 'ASA', density: 1.05, gbpPerKg: 27.99 },
  { id: 'tpu-ams', name: 'TPU for AMS', density: 1.26, gbpPerKg: 30.99 },
  { id: 'pla-cf', name: 'PLA-CF', density: 1.22, gbpPerKg: 28.99 },
  { id: 'pc', name: 'PC', density: 1.185, gbpPerKg: 36.99 },
  { id: 'paht-cf', name: 'PAHT-CF', density: 1.06, gbpPerKg: 91.98 },
  { id: 'support-pla', name: 'Support for PLA', density: 1.3, gbpPerKg: 41.98 },
];

export const DEFAULT_MATERIAL = PRINT_MATERIALS[0]!;

export const materialOf = (id: string | undefined): PrintMaterial =>
  PRINT_MATERIALS.find((m) => m.id === id) ?? DEFAULT_MATERIAL;
