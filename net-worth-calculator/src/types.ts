export type Currency = 'EUR' | 'USD' | 'GBP' | 'CHF';
export type Theme = 'light' | 'dark';

export const LIQUID_KEYS = ['equities', 'bonds', 'crypto', 'metals', 'investCash'] as const;
export type LiquidKey = (typeof LIQUID_KEYS)[number];

export type MetalForm = 'bullion' | 'etf' | 'jewelry';

export interface Holding {
  id: string;
  name: string;
  value: number;
  /** Only used for precious metals. */
  metalForm?: MetalForm;
}

export type PropertyKind = 'primary' | 'investment';

export interface Property {
  id: string;
  name: string;
  kind: PropertyKind;
  marketValue: number;
  mortgage: number;
  /** Investment properties only: show equity in the "All Investments" view. */
  includeInAllInvestments: boolean;
}

export interface Liability {
  id: string;
  name: string;
  balance: number;
}

export interface Settings {
  includeEmergencyInLiquid: boolean;
  excludeJewelry: boolean;
}

export type ViewMode = 'liquid' | 'networth' | 'allinv';

export interface AppState {
  version: 1;
  currency: Currency;
  theme: Theme;
  view: ViewMode;
  holdings: Record<LiquidKey, Holding[]>;
  emergencyFund: Holding[];
  properties: Property[];
  liabilities: Liability[];
  settings: Settings;
  targets: Record<LiquidKey, number>;
  newCash: number;
}

/** Every slice/row the app can show. Order = fixed colour slot order. */
export type SliceKey = LiquidKey | 'emergency' | 'investProp' | 'primaryHome' | 'jewelry' | 'otherDebt';

export const LABELS: Record<SliceKey, string> = {
  equities: 'ETFs & Stocks',
  bonds: 'Bonds & Fixed Income',
  crypto: 'Crypto',
  metals: 'Precious Metals',
  investCash: 'Investable Cash',
  emergency: 'Emergency Fund',
  investProp: 'Investment Property / Land (equity)',
  primaryHome: 'Primary Residence (equity)',
  jewelry: 'Personal Jewelry',
  otherDebt: 'Other Liabilities',
};

/** Validated categorical palette (fixed order, colour follows the entity). */
export const COLORS: Record<SliceKey, { light: string; dark: string }> = {
  equities: { light: '#257de0', dark: '#338ced' },
  bonds: { light: '#f47230', dark: '#e76624' },
  crypto: { light: '#00b894', dark: '#00a888' },
  metals: { light: '#f2a600', dark: '#d28e05' },
  investCash: { light: '#ee7fac', dark: '#e24d8b' },
  emergency: { light: '#008a17', dark: '#0aac23' },
  investProp: { light: '#6a4ce2', dark: '#9887ef' },
  primaryHome: { light: '#ec4647', dark: '#eb6263' },
  jewelry: { light: '#8a8a8a', dark: '#7a7a7a' },
  otherDebt: { light: '#5c5c5c', dark: '#9c9c9c' },
};
