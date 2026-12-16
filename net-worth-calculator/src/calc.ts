import { LIQUID_KEYS, LABELS } from './types';
import type { AppState, Holding, LiquidKey, Property, SliceKey, ViewMode } from './types';

const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Percentage that never divides by zero or by a negative base. */
export const pct = (value: number, base: number): number | null => (base > 0 ? (value / base) * 100 : null);

export const equity = (p: Property) => n(p.marketValue) - n(p.mortgage);
export const ltv = (p: Property): number | null =>
  n(p.marketValue) > 0 ? (n(p.mortgage) / n(p.marketValue)) * 100 : n(p.mortgage) > 0 ? Infinity : null;

/** Value of a holding that counts as investable (jewelry may be excluded). */
export const isInvestable = (h: Holding, key: LiquidKey, excludeJewelry: boolean) =>
  !(key === 'metals' && excludeJewelry && h.metalForm === 'jewelry');

export interface Totals {
  byLiquid: Record<LiquidKey, number>;
  liquidCore: number; // ETFs + bonds + metals + crypto + investable cash
  liquidInvestable: number; // liquidCore (+ emergency fund if toggled on)
  emergency: number;
  jewelryExcluded: number; // jewelry held but excluded from investable totals
  propertyValue: number;
  mortgages: number;
  primaryEquity: number;
  investEquity: number;
  investEquityInAllInv: number;
  realEstateEquity: number;
  otherLiabilities: number;
  grossAssets: number;
  liabilities: number;
  netWorth: number;
  overallLtv: number | null;
  debtToAsset: number | null;
  underwater: Property[];
}

export function computeTotals(s: AppState): Totals {
  const ex = s.settings.excludeJewelry;
  const byLiquid = {} as Record<LiquidKey, number>;
  let jewelryExcluded = 0;
  for (const k of LIQUID_KEYS) {
    byLiquid[k] = 0;
    for (const h of s.holdings[k]) {
      if (isInvestable(h, k, ex)) byLiquid[k] += n(h.value);
      else jewelryExcluded += n(h.value);
    }
  }
  const liquidCore = sum(LIQUID_KEYS.map((k) => byLiquid[k]));
  const emergency = sum(s.emergencyFund.map((h) => n(h.value)));
  const primary = s.properties.filter((p) => p.kind === 'primary');
  const invest = s.properties.filter((p) => p.kind === 'investment');
  const propertyValue = sum(s.properties.map((p) => n(p.marketValue)));
  const mortgages = sum(s.properties.map((p) => n(p.mortgage)));
  const primaryEquity = sum(primary.map(equity));
  const investEquity = sum(invest.map(equity));
  const investEquityInAllInv = sum(invest.filter((p) => p.includeInAllInvestments).map(equity));
  const otherLiabilities = sum(s.liabilities.map((l) => n(l.balance)));
  // Excluded jewelry is still something you own, so it stays in net worth.
  const grossAssets = liquidCore + emergency + jewelryExcluded + propertyValue;
  const liabilities = mortgages + otherLiabilities;
  return {
    byLiquid,
    liquidCore,
    liquidInvestable: liquidCore + (s.settings.includeEmergencyInLiquid ? emergency : 0),
    emergency,
    jewelryExcluded,
    propertyValue,
    mortgages,
    primaryEquity,
    investEquity,
    investEquityInAllInv,
    realEstateEquity: primaryEquity + investEquity,
    otherLiabilities,
    grossAssets,
    liabilities,
    netWorth: grossAssets - liabilities,
    overallLtv: propertyValue > 0 ? (mortgages / propertyValue) * 100 : null,
    debtToAsset: grossAssets > 0 ? (liabilities / grossAssets) * 100 : null,
    underwater: s.properties.filter((p) => equity(p) < 0),
  };
}

export interface Slice {
  key: SliceKey;
  label: string;
  value: number; // may be negative (underwater equity, debts)
  pct: number | null; // share of the view's base
}

export interface ViewData {
  slices: Slice[];
  base: number;
  baseLabel: string;
  /** Slices with value <= 0 cannot be drawn in a donut. */
  hiddenNegative: Slice[];
}

export function viewData(s: AppState, t: Totals, view: ViewMode): ViewData {
  const liquid: [SliceKey, number][] = LIQUID_KEYS.map((k) => [k, t.byLiquid[k]]);
  let rows: [SliceKey, number][];
  let base: number;
  let baseLabel: string;
  if (view === 'liquid') {
    rows = [...liquid];
    if (s.settings.includeEmergencyInLiquid) rows.push(['emergency', t.emergency]);
    base = t.liquidInvestable;
    baseLabel = 'Liquid Investable Portfolio';
  } else if (view === 'networth') {
    rows = [...liquid, ['emergency', t.emergency], ['investProp', t.investEquity], ['primaryHome', t.primaryEquity]];
    if (t.jewelryExcluded) rows.push(['jewelry', t.jewelryExcluded]);
    if (t.otherLiabilities) rows.push(['otherDebt', -t.otherLiabilities]);
    base = t.netWorth;
    baseLabel = 'Total Net Worth';
  } else {
    rows = [...liquid, ['investProp', t.investEquityInAllInv]];
    base = t.liquidCore + t.investEquityInAllInv;
    baseLabel = 'All Investments (Liquid + Illiquid)';
  }
  const slices = rows.map(([key, value]) => ({ key, label: LABELS[key], value, pct: pct(value, base) }));
  return { slices, base, baseLabel, hiddenNegative: slices.filter((x) => x.value < 0) };
}

export interface BreakdownRow {
  key: SliceKey;
  label: string;
  value: number;
  pctLiquid: number | null;
  pctNetWorth: number | null;
  items: { name: string; value: number; detail?: string }[];
}

export function breakdown(s: AppState, t: Totals, fmt: (v: number) => string = (v) => String(Math.round(v))): BreakdownRow[] {
  const ex = s.settings.excludeJewelry;
  const nw = t.netWorth;
  const rows: BreakdownRow[] = LIQUID_KEYS.map((k) => ({
    key: k,
    label: LABELS[k],
    value: t.byLiquid[k],
    pctLiquid: pct(t.byLiquid[k], t.liquidInvestable),
    pctNetWorth: pct(t.byLiquid[k], nw),
    items: s.holdings[k]
      .filter((h) => isInvestable(h, k, ex))
      .map((h) => ({ name: h.name, value: n(h.value), detail: h.metalForm ? metalLabel(h.metalForm) : undefined })),
  }));
  rows.push({
    key: 'emergency',
    label: LABELS.emergency,
    value: t.emergency,
    pctLiquid: s.settings.includeEmergencyInLiquid ? pct(t.emergency, t.liquidInvestable) : null,
    pctNetWorth: pct(t.emergency, nw),
    items: s.emergencyFund.map((h) => ({ name: h.name, value: n(h.value) })),
  });
  if (t.jewelryExcluded) {
    rows.push({
      key: 'jewelry',
      label: LABELS.jewelry,
      value: t.jewelryExcluded,
      pctLiquid: null,
      pctNetWorth: pct(t.jewelryExcluded, nw),
      items: s.holdings.metals.filter((h) => !isInvestable(h, 'metals', ex)).map((h) => ({ name: h.name, value: n(h.value) })),
    });
  }
  const propRow = (key: 'investProp' | 'primaryHome', kind: Property['kind'], value: number): BreakdownRow => ({
    key,
    label: LABELS[key],
    value,
    pctLiquid: null,
    pctNetWorth: pct(value, nw),
    items: s.properties
      .filter((p) => p.kind === kind)
      .map((p) => ({ name: p.name, value: equity(p), detail: propDetail(p, fmt) })),
  });
  rows.push(propRow('investProp', 'investment', t.investEquity));
  rows.push(propRow('primaryHome', 'primary', t.primaryEquity));
  rows.push({
    key: 'otherDebt',
    label: LABELS.otherDebt,
    value: -t.otherLiabilities,
    pctLiquid: null,
    pctNetWorth: pct(-t.otherLiabilities, nw),
    items: s.liabilities.map((l) => ({ name: l.name, value: -n(l.balance) })),
  });
  return rows;
}

const metalLabel = (m: string) => (m === 'bullion' ? 'Physical bullion/coins' : m === 'etf' ? 'Metal ETF' : 'Jewelry');
const propDetail = (p: Property, fmt: (v: number) => string) => {
  const l = ltv(p);
  return `Value ${fmt(n(p.marketValue))} − loan ${fmt(n(p.mortgage))}${l === null ? '' : ` · LTV ${Number.isFinite(l) ? l.toFixed(1) + '%' : '∞'}`}`;
};

// ---------------------------------------------------------------------------
// Rebalancer: deploy new cash without selling.
// ---------------------------------------------------------------------------

export interface RebalanceRow {
  key: LiquidKey;
  label: string;
  current: number;
  currentPct: number | null;
  targetPct: number;
  variancePp: number | null; // current% − target%
  overUnder: number; // € amount vs target on today's total (+ overweight / − underweight)
  buy: number;
  afterPct: number | null;
}

export interface RebalancePlan {
  rows: RebalanceRow[];
  targetSum: number;
  targetsValid: boolean;
  newCash: number;
  remainingDeviation: number; // sum of |after% − target%| / 2 in pp
}

/**
 * Minimises the squared %-point deviation from target after adding `cash`,
 * subject to buy_i >= 0 (no selling). The KKT solution is "water filling":
 * buy_i = max(0, gap_i − k) where gap_i = target_i·(T + cash) − current_i and
 * k >= 0 is the common residual shortfall chosen so Σ buy_i = cash.
 */
export function rebalance(current: Record<LiquidKey, number>, targets: Record<LiquidKey, number>, cashIn: number): RebalancePlan {
  const cash = Math.max(0, n(cashIn));
  const targetSum = sum(LIQUID_KEYS.map((k) => Math.max(0, n(targets[k]))));
  const targetsValid = Math.abs(targetSum - 100) < 0.01;
  // Normalise so the plan is still usable while the user is mid-edit.
  const w = (k: LiquidKey) => (targetSum > 0 ? Math.max(0, n(targets[k])) / targetSum : 0);
  const T = sum(LIQUID_KEYS.map((k) => Math.max(0, n(current[k]))));
  const T2 = T + cash;
  const gaps = LIQUID_KEYS.map((k) => w(k) * T2 - Math.max(0, n(current[k])));
  const buys = waterFill(gaps, cash, targetSum > 0 ? LIQUID_KEYS.map(w) : null);

  const rows = LIQUID_KEYS.map((k, i) => {
    const cur = Math.max(0, n(current[k]));
    const curPct = pct(cur, T);
    const tp = targetSum > 0 ? w(k) * 100 : 0;
    return {
      key: k,
      label: LABELS[k],
      current: cur,
      currentPct: curPct,
      targetPct: n(targets[k]),
      variancePp: curPct === null ? null : curPct - tp,
      overUnder: cur - w(k) * T,
      buy: buys[i],
      afterPct: pct(cur + buys[i], T2),
    };
  });
  const remainingDeviation =
    sum(rows.map((r) => (r.afterPct === null ? 0 : Math.abs(r.afterPct - (targetSum > 0 ? w(r.key) * 100 : 0))))) / 2;
  return { rows, targetSum, targetsValid, newCash: cash, remainingDeviation };
}

function waterFill(gaps: number[], cash: number, weights: number[] | null): number[] {
  if (cash <= 0) return gaps.map(() => 0);
  // No targets set: split evenly so the cash is still accounted for.
  if (!weights) return gaps.map(() => cash / gaps.length);
  const pos = gaps.filter((g) => g > 0).sort((a, b) => b - a);
  if (pos.length === 0) {
    // Everything is already at/over target (only possible if cash ≈ 0): follow weights.
    return weights.map((x) => x * cash);
  }
  // Find k such that Σ max(0, g − k) = cash.
  let k = 0;
  let acc = 0;
  for (let i = 0; i < pos.length; i++) {
    acc += pos[i];
    const next = i + 1 < pos.length ? pos[i + 1] : 0;
    const cand = (acc - cash) / (i + 1);
    if (cand >= next) {
      k = cand;
      break;
    }
    k = cand;
  }
  k = Math.max(0, k);
  const buys = gaps.map((g) => Math.max(0, g - k));
  // Correct floating-point drift so the plan sums exactly to `cash`.
  const total = sum(buys);
  return total > 0 ? buys.map((b) => (b / total) * cash) : buys;
}
