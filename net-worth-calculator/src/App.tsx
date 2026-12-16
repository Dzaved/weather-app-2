import { useEffect, useMemo, useRef, useState } from 'react';
import { Database, FileJson, Lock, Moon, Sun, Trash2, Upload } from 'lucide-react';
import { breakdown, computeTotals, rebalance, viewData } from './calc';
import { AllocationCard, BreakdownTable, KpiBar, Rebalancer } from './Dashboard';
import { Editors } from './Editors';
import { money } from './format';
import { exportCsv, exportJson, readFile } from './io';
import { demoState, emptyState, loadState, sanitize, saveState } from './state';
import type { AppState, Currency } from './types';
import { Button, Card } from './ui';

export default function App() {
  const [s, setS] = useState<AppState>(loadState);
  const [toast, setToast] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (fn: (s: AppState) => AppState) => setS(fn);
  const dark = s.theme === 'dark';

  useEffect(() => saveState(s), [s]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(id);
  }, [toast]);

  const fmt = (v: number) => money(v, s.currency);
  const t = useMemo(() => computeTotals(s), [s]);
  const v = useMemo(() => viewData(s, t, s.view), [s, t]);
  const rows = useMemo(() => breakdown(s, t, (x) => money(x, s.currency)), [s, t]);
  const plan = useMemo(() => rebalance(t.byLiquid, s.targets, s.newCash), [t, s.targets, s.newCash]);

  const onImport = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = sanitize(JSON.parse(await readFile(file)));
      setS(parsed);
      setToast('Backup restored.');
    } catch {
      setToast('That file is not a valid JSON backup.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="mx-auto max-w-[1400px] px-3 pb-16 pt-5 sm:px-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight sm:text-xl">Portfolio &amp; Net Worth Allocation Calculator</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Lock size={12} /> 100% private — everything stays in this browser (localStorage). No accounts, no servers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Currency"
            value={s.currency}
            onChange={(e) => set((st) => ({ ...st, currency: e.target.value as Currency }))}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium dark:border-white/10 dark:bg-[#171a21]"
          >
            <option value="EUR">EUR €</option>
            <option value="USD">USD $</option>
            <option value="GBP">GBP £</option>
            <option value="CHF">CHF</option>
          </select>
          <Button variant="primary" onClick={() => { setS(demoState(s)); setToast('Demo data loaded.'); }}>
            <Database size={13} /> Load Demo Data
          </Button>
          <Button onClick={() => exportJson(s)} title="Download a JSON backup">
            <FileJson size={13} /> Export
          </Button>
          <Button onClick={() => fileRef.current?.click()} title="Restore from a JSON backup">
            <Upload size={13} /> Import
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />
          <Button
            variant="danger"
            onClick={() => {
              if (confirm('Clear all data? This cannot be undone (export a backup first if needed).')) {
                setS(emptyState(s));
                setToast('All data cleared.');
              }
            }}
          >
            <Trash2 size={13} /> Clear All
          </Button>
          <button
            type="button"
            onClick={() => set((st) => ({ ...st, theme: dark ? 'light' : 'dark' }))}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/10 dark:bg-[#171a21] dark:text-slate-300 dark:hover:bg-white/5"
          >
            {dark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      <KpiBar t={t} c={s.currency} s={s} />

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="order-2 min-w-0 lg:order-1">
          <Card title="Holdings, Property & Debts">
            <Editors s={s} set={set} dark={dark} />
          </Card>
        </div>
        <div className="order-1 min-w-0 space-y-4 lg:order-2">
          <AllocationCard v={v} view={s.view} setView={(view) => set((st) => ({ ...st, view }))} c={s.currency} dark={dark} />
          <BreakdownTable rows={rows} t={t} c={s.currency} dark={dark} onCsv={() => exportCsv(rows, s.currency, t.netWorth, t.liquidInvestable)} />
          <Rebalancer s={s} plan={plan} set={set} dark={dark} />
        </div>
      </div>

      <footer className="mt-8 text-center text-[11px] leading-relaxed text-slate-400">
        Net Worth = Liquid {fmt(t.liquidCore)} + Emergency {fmt(t.emergency)}
        {t.jewelryExcluded ? <> + Jewelry {fmt(t.jewelryExcluded)}</> : null} + Property {fmt(t.propertyValue)} − Mortgages {fmt(t.mortgages)} − Other debt {fmt(t.otherLiabilities)} = <b>{fmt(t.netWorth)}</b>
        <br />
        For information only — not financial advice.
      </footer>

      {toast && (
        <div role="status" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-xs text-white shadow-lg dark:bg-slate-700">
          {toast}
        </div>
      )}
    </div>
  );
}
