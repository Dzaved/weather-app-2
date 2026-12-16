import type { Currency } from './types';

const LOCALE: Record<Currency, string> = { EUR: 'de-DE', USD: 'en-US', GBP: 'en-GB', CHF: 'de-CH' };
export const SYMBOL: Record<Currency, string> = { EUR: '€', USD: '$', GBP: '£', CHF: 'CHF' };

const cache = new Map<string, Intl.NumberFormat>();
const nf = (c: Currency, digits: number) => {
  const key = c + digits;
  if (!cache.has(key)) {
    cache.set(key, new Intl.NumberFormat(LOCALE[c], { style: 'currency', currency: c, minimumFractionDigits: digits, maximumFractionDigits: digits }));
  }
  return cache.get(key)!;
};

export const money = (v: number, c: Currency, digits = 0) => nf(c, digits).format(Object.is(v, -0) ? 0 : v);
export const percent = (v: number | null, digits = 1) =>
  v === null ? '—' : !Number.isFinite(v) ? '∞' : `${v.toFixed(digits)}%`;
export const signedPp = (v: number | null) => (v === null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(1)} pp`);
