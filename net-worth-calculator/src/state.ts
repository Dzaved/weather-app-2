import { LIQUID_KEYS } from './types';
import type { AppState, Currency, Holding, LiquidKey, Liability, MetalForm, Property } from './types';

export const STORAGE_KEY = 'nwac:v1';

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);

const emptyHoldings = (): Record<LiquidKey, Holding[]> => ({ equities: [], bonds: [], crypto: [], metals: [], investCash: [] });

export const DEFAULT_TARGETS: Record<LiquidKey, number> = { equities: 60, bonds: 17, crypto: 5, metals: 12, investCash: 6 };

export function emptyState(prev?: Pick<AppState, 'currency' | 'theme'>): AppState {
  return {
    version: 1,
    currency: prev?.currency ?? 'EUR',
    theme: prev?.theme ?? 'light',
    view: 'liquid',
    holdings: emptyHoldings(),
    emergencyFund: [],
    properties: [],
    liabilities: [],
    settings: { includeEmergencyInLiquid: false, excludeJewelry: true },
    targets: { ...DEFAULT_TARGETS },
    newCash: 0,
  };
}

export function demoState(prev?: Pick<AppState, 'currency' | 'theme'>): AppState {
  const h = (name: string, value: number, metalForm?: MetalForm): Holding => ({ id: uid(), name, value, ...(metalForm ? { metalForm } : {}) });
  return {
    ...emptyState(prev),
    holdings: {
      equities: [h('Vanguard FTSE All-World (VWCE)', 78000), h('iShares MSCI EM IMI', 9500), h('Individual equities', 6200)],
      bonds: [h('Global Aggregate Bond ETF (EUR hedged)', 14000), h('German Bunds 2030', 4000)],
      crypto: [h('Bitcoin (BTC)', 7400), h('Ethereum (ETH)', 2100), h('Altcoins', 600)],
      metals: [h('Gold coins (Krugerrand)', 6800, 'bullion'), h('Physical gold ETC (4GLD)', 3200, 'etf'), h('Family jewelry', 2500, 'jewelry')],
      investCash: [h('Broker cash (awaiting deployment)', 3000)],
    },
    emergencyFund: [h('High-yield savings (6 months)', 18000)],
    properties: [
      { id: uid(), name: 'Family home', kind: 'primary', marketValue: 420000, mortgage: 265000, includeInAllInvestments: false },
      { id: uid(), name: 'Rental flat', kind: 'investment', marketValue: 210000, mortgage: 150000, includeInAllInvestments: true },
      { id: uid(), name: 'Forest land plot', kind: 'investment', marketValue: 35000, mortgage: 0, includeInAllInvestments: true },
    ],
    liabilities: [
      { id: uid(), name: 'Car finance', balance: 12500 },
      { id: uid(), name: 'Credit card', balance: 900 },
    ],
    newCash: 5000,
  };
}

// ---------------------------------------------------------------------------
// Validation for localStorage / imported JSON (never trust the file).
// ---------------------------------------------------------------------------

const num = (x: unknown) => {
  const v = typeof x === 'string' ? parseFloat(x) : x;
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
};
const str = (x: unknown, fallback = '') => (typeof x === 'string' ? x.slice(0, 200) : fallback);
const arr = (x: unknown): Record<string, unknown>[] =>
  Array.isArray(x) ? x.filter((i): i is Record<string, unknown> => !!i && typeof i === 'object') : [];
const CURRENCIES: Currency[] = ['EUR', 'USD', 'GBP', 'CHF'];

const holding = (o: Record<string, unknown>, metals = false): Holding => {
  const h: Holding = { id: str(o.id) || uid(), name: str(o.name, 'Untitled'), value: num(o.value) };
  if (metals) h.metalForm = o.metalForm === 'etf' || o.metalForm === 'jewelry' ? o.metalForm : 'bullion';
  return h;
};

export function sanitize(raw: unknown): AppState {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const hs = (r.holdings ?? {}) as Record<string, unknown>;
  const holdings = emptyHoldings();
  for (const k of LIQUID_KEYS) holdings[k] = arr(hs[k]).map((o) => holding(o, k === 'metals'));
  const settings = (r.settings ?? {}) as Record<string, unknown>;
  const targets = (r.targets ?? {}) as Record<string, unknown>;
  return {
    version: 1,
    currency: CURRENCIES.includes(r.currency as Currency) ? (r.currency as Currency) : base.currency,
    theme: r.theme === 'dark' ? 'dark' : 'light',
    view: r.view === 'networth' || r.view === 'allinv' ? r.view : 'liquid',
    holdings,
    emergencyFund: arr(r.emergencyFund).map((o) => holding(o)),
    properties: arr(r.properties).map(
      (o): Property => ({
        id: str(o.id) || uid(),
        name: str(o.name, 'Property'),
        kind: o.kind === 'investment' ? 'investment' : 'primary',
        marketValue: num(o.marketValue),
        mortgage: num(o.mortgage),
        includeInAllInvestments: o.includeInAllInvestments !== false,
      }),
    ),
    liabilities: arr(r.liabilities).map((o): Liability => ({ id: str(o.id) || uid(), name: str(o.name, 'Liability'), balance: num(o.balance) })),
    settings: {
      includeEmergencyInLiquid: settings.includeEmergencyInLiquid === true,
      excludeJewelry: settings.excludeJewelry !== false,
    },
    targets: Object.fromEntries(LIQUID_KEYS.map((k) => [k, k in targets ? num(targets[k]) : DEFAULT_TARGETS[k]])) as Record<LiquidKey, number>,
    newCash: num(r.newCash),
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return sanitize(JSON.parse(raw));
  } catch {
    /* corrupted storage → start fresh */
  }
  const s = emptyState();
  s.theme = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  return s;
}

export function saveState(s: AppState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage full or disabled – app still works in-memory */
  }
}
