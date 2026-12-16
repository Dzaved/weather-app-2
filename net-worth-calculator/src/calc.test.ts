import { describe, expect, it } from 'vitest';
import { computeTotals, rebalance, viewData, pct, ltv } from './calc';
import { demoState, emptyState, sanitize } from './state';

describe('totals (demo data)', () => {
  const s = demoState();
  const t = computeTotals(s);
  it('liquid investable excludes jewelry and emergency fund', () => {
    expect(t.liquidCore).toBe(93700 + 18000 + 10100 + 10000 + 3000);
    expect(t.jewelryExcluded).toBe(2500);
    expect(t.liquidInvestable).toBe(t.liquidCore);
  });
  it('follows the exact net worth formulas', () => {
    expect(t.realEstateEquity).toBe(155000 + 60000 + 35000);
    expect(t.grossAssets).toBe(t.liquidCore + 18000 + 2500 + 665000);
    expect(t.liabilities).toBe(415000 + 13400);
    expect(t.netWorth).toBe(t.grossAssets - t.liabilities);
  });
  it('net worth view slices sum to net worth', () => {
    const v = viewData(s, t, 'networth');
    expect(v.slices.reduce((a, b) => a + b.value, 0)).toBeCloseTo(t.netWorth);
    expect(v.slices.reduce((a, b) => a + (b.pct ?? 0), 0)).toBeCloseTo(100);
  });
  it('all-investments view excludes home and emergency fund', () => {
    const v = viewData(s, t, 'allinv');
    expect(v.slices.map((x) => x.key)).not.toContain('primaryHome');
    expect(v.base).toBe(t.liquidCore + 95000);
  });
});

describe('edge cases', () => {
  it('handles zero totals', () => {
    const t = computeTotals(emptyState());
    expect(t.netWorth).toBe(0);
    expect(viewData(emptyState(), t, 'liquid').slices.every((x) => x.pct === null)).toBe(true);
    expect(pct(5, 0)).toBeNull();
    expect(pct(5, -10)).toBeNull();
  });
  it('handles underwater mortgage and negative net worth', () => {
    const s = emptyState();
    s.properties.push({ id: 'a', name: 'x', kind: 'primary', marketValue: 200, mortgage: 300, includeInAllInvestments: false });
    const t = computeTotals(s);
    expect(t.realEstateEquity).toBe(-100);
    expect(t.netWorth).toBe(-100);
    expect(t.underwater).toHaveLength(1);
    expect(ltv(s.properties[0])).toBe(150);
    expect(viewData(s, t, 'networth').slices.every((x) => x.pct === null)).toBe(true);
  });
  it('sanitizes garbage input', () => {
    const s = sanitize({ currency: 'XXX', holdings: { equities: [{ value: '12.5' }, null, 3] }, properties: 'nope' });
    expect(s.currency).toBe('EUR');
    expect(s.holdings.equities).toHaveLength(1);
    expect(s.holdings.equities[0].value).toBe(12.5);
    expect(s.properties).toEqual([]);
  });
});

describe('rebalance (no selling)', () => {
  const targets = { equities: 60, bonds: 20, crypto: 5, metals: 10, investCash: 5 };
  it('spends exactly the new cash, never negative', () => {
    const p = rebalance({ equities: 70000, bonds: 10000, crypto: 8000, metals: 5000, investCash: 7000 }, targets, 5000);
    const buys = p.rows.map((r) => r.buy);
    expect(buys.reduce((a, b) => a + b, 0)).toBeCloseTo(5000);
    expect(Math.min(...buys)).toBeGreaterThanOrEqual(0);
    // overweight categories get nothing
    expect(p.rows.find((r) => r.key === 'crypto')!.buy).toBe(0);
    expect(p.rows.find((r) => r.key === 'equities')!.buy).toBe(0);
  });
  it('hits targets exactly when cash covers all gaps', () => {
    const p = rebalance({ equities: 0, bonds: 0, crypto: 0, metals: 0, investCash: 0 }, targets, 1000);
    expect(p.rows.map((r) => Math.round(r.buy))).toEqual([600, 200, 50, 100, 50]);
  });
  it('water-fills largest gaps first', () => {
    // T=100, cash=10 → T'=110; gaps: eq 66-50=16, bonds 22-20=2, others negative
    const p = rebalance({ equities: 50, bonds: 20, crypto: 10, metals: 10, investCash: 10 }, targets, 10);
    expect(p.rows[0].buy).toBeCloseTo(10);
    expect(p.rows[1].buy).toBeCloseTo(0);
  });
});
