/**
 * Area unit conversions for SR Associates.
 *
 * Regional note: Guntha uses the standard Maharashtra definition:
 *   1 guntha = 33 ft × 33 ft = 1,089 sq ft ≈ 101.17141056 sq m
 *   40 guntha = 1 acre = 43,560 sq ft ≈ 4,046.8564224 sq m
 * Adjust GUNTHA_SQM below if your district uses a different convention.
 */

export type AreaUnit = 'sqm' | 'sqft' | 'guntha' | 'acre' | 'hectare';

export const SQFT_TO_SQM = 0.09290304;
export const GUNTHA_SQM = 1089 * SQFT_TO_SQM; // 101.17141056 sq m
export const ACRE_SQM = 43560 * SQFT_TO_SQM; // 4046.8564224 sq m
export const HECTARE_SQM = 10000;

export const UNIT_TO_SQM: Record<AreaUnit, number> = {
  sqm: 1,
  sqft: SQFT_TO_SQM,
  guntha: GUNTHA_SQM,
  acre: ACRE_SQM,
  hectare: HECTARE_SQM,
};

export interface AreaUnitMeta {
  id: AreaUnit;
  label: string;
  shortLabel: string;
  note?: string;
}

export const AREA_UNITS: AreaUnitMeta[] = [
  { id: 'sqm', label: 'Square Metres', shortLabel: 'sq m' },
  { id: 'sqft', label: 'Square Feet', shortLabel: 'sq ft' },
  { id: 'guntha', label: 'Guntha', shortLabel: 'guntha', note: '1,089 sq ft' },
  { id: 'acre', label: 'Acre', shortLabel: 'acre', note: '40 guntha' },
  { id: 'hectare', label: 'Hectare', shortLabel: 'ha', note: '10,000 sq m' },
];

export function convertArea(value: number, from: AreaUnit, to: AreaUnit): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  const sqm = value * UNIT_TO_SQM[from];
  return sqm / UNIT_TO_SQM[to];
}

export function formatArea(value: number, unit: AreaUnit): string {
  if (!Number.isFinite(value)) return '0';
  if (unit === 'hectare' || unit === 'acre') {
    return value.toLocaleString('en-IN', { maximumFractionDigits: 4, minimumFractionDigits: 2 });
  }
  if (unit === 'guntha') {
    return value.toLocaleString('en-IN', { maximumFractionDigits: 3, minimumFractionDigits: 2 });
  }
  return value.toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
