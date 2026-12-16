import { Fragment, useState, type ReactNode } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ArrowDownRight, ChevronRight, Download, Home, Landmark, PiggyBank, Scale, Sparkles, Wallet } from 'lucide-react';
import type { BreakdownRow, RebalancePlan, Totals, ViewData } from './calc';
import { money, percent, signedPp, SYMBOL } from './format';
import { COLORS } from './types';
import type { AppState, Currency, LiquidKey, SliceKey, ViewMode } from './types';
import { Badge, Button, Card, InfoTip, NumberInput, Swatch } from './ui';

const col = (k: SliceKey, dark: boolean) => COLORS[k][dark ? 'dark' : 'light'];

// ---------------------------------------------------------------- KPI bar
function Kpi({ icon, label, value, sub, badge, tip, negative }: { icon: ReactNode; label: string; value: string; sub?: ReactNode; badge?: ReactNode; tip?: ReactNode; negative?: boolean }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#171a21]">
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        <span className="text-slate-400">{icon}</span>
        {label}
        {tip}
      </div>
      <div className={`mt-1.5 text-2xl font-semibold tracking-tight tabular-nums ${negative ? 'text-red-600 dark:text-red-400' : ''}`}>{value}</div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
        {sub}
        {badge}
      </div>
    </div>
  );
}

export function KpiBar({ t, c, s }: { t: Totals; c: Currency; s: AppState }) {
  const f = (v: number) => money(v, c);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi
        icon={<Landmark size={14} />}
        label="Total Net Worth"
        value={f(t.netWorth)}
        negative={t.netWorth < 0}
        sub={<>Gross assets {f(t.grossAssets)}</>}
        badge={t.netWorth < 0 ? <Badge tone="danger">Negative net worth</Badge> : undefined}
      />
      <Kpi
        icon={<Wallet size={14} />}
        label="Liquid Investable Portfolio"
        value={f(t.liquidInvestable)}
        sub={s.settings.includeEmergencyInLiquid ? <>incl. emergency fund {f(t.emergency)}</> : <>excl. emergency fund {f(t.emergency)}</>}
        tip={<InfoTip>ETFs & stocks + bonds + precious metals + crypto + investable cash. This is the base for sizing positions (e.g. “is gold 5–10% of my portfolio?”), so property and debt don’t distort it.</InfoTip>}
      />
      <Kpi
        icon={<Home size={14} />}
        label="Real Estate Equity"
        value={f(t.realEstateEquity)}
        negative={t.realEstateEquity < 0}
        sub={<>Overall LTV {percent(t.overallLtv)}</>}
        badge={t.underwater.length ? <Badge tone="danger">{t.underwater.length} underwater</Badge> : undefined}
        tip={<InfoTip>Σ (market value − linked mortgage). Overall LTV = all property loans ÷ all property values.</InfoTip>}
      />
      <Kpi
        icon={<ArrowDownRight size={14} />}
        label="Total Debt / Liabilities"
        value={f(t.liabilities)}
        sub={<>Debt-to-asset {percent(t.debtToAsset)}</>}
        badge={t.debtToAsset !== null && t.debtToAsset > 60 ? <Badge tone="warn">High leverage</Badge> : undefined}
        tip={<InfoTip>Mortgages {f(t.mortgages)} + other liabilities {f(t.otherLiabilities)}. Debt-to-asset = total liabilities ÷ total gross assets.</InfoTip>}
      />
    </div>
  );
}

// ---------------------------------------------------------------- Allocation donut
const VIEWS: { id: ViewMode; label: string; hint: string }[] = [
  { id: 'liquid', label: 'Liquid Investable %', hint: 'Best for sizing gold, ETFs and crypto.' },
  { id: 'networth', label: 'Total Net Worth %', hint: 'Liquid assets + emergency fund + net property equity − other debt.' },
  { id: 'allinv', label: 'All Investments %', hint: 'Liquid assets + investment property/land equity. Excludes your home and emergency fund.' },
];

export function AllocationCard({ v, view, setView, c, dark }: { v: ViewData; view: ViewMode; setView: (v: ViewMode) => void; c: Currency; dark: boolean }) {
  const drawable = v.slices.filter((x) => x.value > 0);
  const drawTotal = drawable.reduce((a, b) => a + b.value, 0);
  const baseBad = v.base <= 0;
  const surface = dark ? '#171a21' : '#ffffff';
  return (
    <Card
      title="Allocation"
      icon={<Scale size={15} />}
      actions={
        <div role="tablist" aria-label="Allocation view" className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-white/5">
          {VIEWS.map((x) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={view === x.id}
              onClick={() => setView(x.id)}
              className={`rounded-md px-2.5 py-1.5 font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${view === x.id ? 'bg-white text-slate-900 shadow-sm dark:bg-[#232733] dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      }
    >
      <p className="-mt-2 mb-3 text-xs text-slate-500 dark:text-slate-400">{VIEWS.find((x) => x.id === view)!.hint}</p>
      {baseBad && (
        <div className="mb-3">
          <Badge tone="danger">
            {v.baseLabel} is {money(v.base, c)} — percentages are not meaningful; the chart shows the mix of positive holdings only.
          </Badge>
        </div>
      )}
      <div className="grid items-center gap-4 md:grid-cols-[minmax(0,240px)_1fr]">
        <div className="relative mx-auto h-[220px] w-full max-w-[240px]">
          {drawTotal > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={drawable} dataKey="value" nameKey="label" innerRadius="64%" outerRadius="96%" paddingAngle={drawable.length > 1 ? 1 : 0} stroke={surface} strokeWidth={2} startAngle={90} endAngle={-270} isAnimationActive={false}>
                  {drawable.map((x) => (
                    <Cell key={x.key} fill={col(x.key, dark)} />
                  ))}
                </Pie>
                <Tooltip
                  cursor={false}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof drawable)[number];
                    return (
                      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-white/10 dark:bg-[#232733]">
                        <div className="flex items-center gap-1.5 font-medium">
                          <Swatch color={col(d.key, dark)} />
                          {d.label}
                        </div>
                        <div className="mt-1 tabular-nums text-slate-600 dark:text-slate-300">
                          {money(d.value, c)} · <b>{percent(d.pct)}</b>
                        </div>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-full border-[18px] border-slate-100 dark:border-white/5" />
          )}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[10px] uppercase tracking-wider text-slate-400">Base</span>
            <span className={`text-lg font-semibold tabular-nums ${v.base < 0 ? 'text-red-600 dark:text-red-400' : ''}`}>{money(v.base, c)}</span>
          </div>
        </div>
        <ul className="space-y-1.5 text-sm">
          {v.slices.map((x) => (
            <li key={x.key} className="flex items-center gap-2">
              <Swatch color={col(x.key, dark)} />
              <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-300">{x.label}</span>
              <span className={`tabular-nums ${x.value < 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}>{money(x.value, c)}</span>
              <span className="w-14 text-right font-medium tabular-nums">{percent(x.pct)}</span>
            </li>
          ))}
          {drawTotal === 0 && <li className="text-xs text-slate-400">Add holdings or load the demo data to see your allocation.</li>}
          {v.hiddenNegative.length > 0 && (
            <li className="pt-1 text-[11px] text-slate-400">Negative items (debts, underwater equity) reduce the base but can’t be drawn as donut slices.</li>
          )}
        </ul>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- Breakdown table
export function BreakdownTable({ rows, t, c, dark, onCsv }: { rows: BreakdownRow[]; t: Totals; c: Currency; dark: boolean; onCsv: () => void }) {
  const [open, setOpen] = useState<Set<SliceKey>>(new Set());
  const toggle = (k: SliceKey) => setOpen((o) => {
    const n = new Set(o);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    return n;
  });
  const f = (v: number) => money(v, c);
  return (
    <Card
      title="Breakdown"
      icon={<PiggyBank size={15} />}
      actions={
        <Button onClick={onCsv} title="Download breakdown as CSV">
          <Download size={13} /> CSV
        </Button>
      }
    >
      <div className="-mx-4 overflow-x-auto sm:-mx-5">
        <table className="w-full min-w-[560px] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-100 text-left text-[11px] uppercase tracking-wider text-slate-400 dark:border-white/5">
              <th className="px-4 py-2 font-medium sm:px-5">Category</th>
              <th className="px-2 py-2 text-right font-medium">Value</th>
              <th className="px-2 py-2 text-right font-medium">% Liquid</th>
              <th className="px-4 py-2 text-right font-medium sm:px-5">% Net Worth</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isOpen = open.has(r.key);
              const neg = r.value < 0;
              return (
                <Fragment key={r.key}>
                  <tr className="border-b border-slate-50 hover:bg-slate-50/70 dark:border-white/[0.03] dark:hover:bg-white/[0.02]">
                    <td className="px-4 py-2 sm:px-5">
                      <button type="button" onClick={() => toggle(r.key)} disabled={!r.items.length} aria-expanded={isOpen} className="flex items-center gap-2 text-left disabled:cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded">
                        <ChevronRight size={13} className={`text-slate-400 transition ${isOpen ? 'rotate-90' : ''} ${r.items.length ? '' : 'opacity-0'}`} />
                        <Swatch color={col(r.key, dark)} />
                        <span>{r.label}</span>
                        {r.items.length > 0 && <span className="text-[11px] text-slate-400">({r.items.length})</span>}
                        {(r.key === 'primaryHome' || r.key === 'investProp') && neg && <Badge tone="danger">Negative equity</Badge>}
                      </button>
                    </td>
                    <td className={`px-2 py-2 text-right ${neg ? 'text-red-600 dark:text-red-400' : ''}`}>{f(r.value)}</td>
                    <td className="px-2 py-2 text-right text-slate-500 dark:text-slate-400">{percent(r.pctLiquid)}</td>
                    <td className="px-4 py-2 text-right sm:px-5">{percent(r.pctNetWorth)}</td>
                  </tr>
                  {isOpen &&
                    r.items.map((i, idx) => (
                      <tr key={idx} className="bg-slate-50/60 text-xs dark:bg-white/[0.015]">
                        <td className="py-1.5 pl-14 pr-2 sm:pl-[3.75rem]">
                          <div className="text-slate-700 dark:text-slate-300">{i.name || <i className="text-slate-400">Untitled</i>}</div>
                          {i.detail && <div className="text-[11px] text-slate-400">{i.detail}</div>}
                        </td>
                        <td className={`px-2 py-1.5 text-right ${i.value < 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-600 dark:text-slate-300'}`}>{f(i.value)}</td>
                        <td />
                        <td />
                      </tr>
                    ))}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot className="text-sm font-semibold">
            <tr className="border-t border-slate-200 dark:border-white/10">
              <td className="px-4 pt-3 sm:px-5">Liquid Investable Total</td>
              <td className="px-2 pt-3 text-right">{f(t.liquidInvestable)}</td>
              <td className="px-2 pt-3 text-right text-slate-500 dark:text-slate-400">{t.liquidInvestable > 0 ? '100.0%' : '—'}</td>
              <td className="px-4 pt-3 text-right sm:px-5">{percent(t.netWorth > 0 ? (t.liquidInvestable / t.netWorth) * 100 : null)}</td>
            </tr>
            <tr>
              <td className="px-4 pt-1.5 sm:px-5">Total Net Worth</td>
              <td className={`px-2 pt-1.5 text-right ${t.netWorth < 0 ? 'text-red-600 dark:text-red-400' : ''}`}>{f(t.netWorth)}</td>
              <td />
              <td className="px-4 pt-1.5 text-right sm:px-5">{t.netWorth > 0 ? '100.0%' : '—'}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {t.netWorth <= 0 && (
        <p className="mt-3">
          <Badge tone="danger">Net worth is not positive — % of net worth is shown as “—”.</Badge>
        </p>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- Rebalancer
export function Rebalancer({ s, plan, set, dark }: { s: AppState; plan: RebalancePlan; set: (fn: (s: AppState) => AppState) => void; dark: boolean }) {
  const c = s.currency;
  const f = (v: number) => money(v, c);
  const diff = plan.targetSum - 100;
  const setTarget = (k: LiquidKey, v: number) => set((st) => ({ ...st, targets: { ...st.targets, [k]: v } }));
  const totalBuy = plan.rows.reduce((a, r) => a + r.buy, 0);
  return (
    <Card
      title="Target Allocation & Deploy New Cash"
      icon={<Sparkles size={15} />}
      actions={
        plan.targetsValid ? (
          <Badge tone="ok">Targets sum to 100%</Badge>
        ) : (
          <Badge tone="warn">
            Targets sum to {plan.targetSum.toFixed(1)}% ({diff > 0 ? '+' : ''}
            {diff.toFixed(1)})
          </Badge>
        )
      }
    >
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-xs text-slate-500 dark:text-slate-400">
          New Cash to Invest
          <NumberInput className="mt-1 w-44" ariaLabel="New cash to invest" prefix={SYMBOL[c]} value={s.newCash} onChange={(newCash) => set((st) => ({ ...st, newCash }))} />
        </label>
        <p className="max-w-md flex-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Fresh cash is routed to the most underweight categories first, so you move as close to target as possible <b>without selling anything</b>. Based on the 5 liquid categories (emergency fund never included).
          {!plan.targetsValid && plan.targetSum > 0 && ' Targets are normalised to 100% until fixed.'}
        </p>
      </div>
      <div className="-mx-4 overflow-x-auto sm:-mx-5">
        <table className="w-full min-w-[640px] text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-100 text-left text-[11px] uppercase tracking-wider text-slate-400 dark:border-white/5">
              <th className="px-4 py-2 font-medium sm:px-5">Category</th>
              <th className="px-2 py-2 text-right font-medium">Current</th>
              <th className="px-2 py-2 text-right font-medium">Target</th>
              <th className="px-2 py-2 text-right font-medium">Variance</th>
              <th className="px-2 py-2 text-right font-medium">Over / Under</th>
              <th className="px-2 py-2 text-right font-medium">Buy</th>
              <th className="px-4 py-2 text-right font-medium sm:px-5">After</th>
            </tr>
          </thead>
          <tbody>
            {plan.rows.map((r) => {
              const over = r.overUnder > 0.5;
              const under = r.overUnder < -0.5;
              return (
                <tr key={r.key} className="border-b border-slate-50 dark:border-white/[0.03]">
                  <td className="px-4 py-2 sm:px-5">
                    <span className="flex items-center gap-2">
                      <Swatch color={COLORS[r.key][dark ? 'dark' : 'light']} />
                      {r.label}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-right">
                    <div>{percent(r.currentPct)}</div>
                    <div className="text-[11px] text-slate-400">{f(r.current)}</div>
                  </td>
                  <td className="px-2 py-2 text-right">
                    <NumberInput className="ml-auto w-20" ariaLabel={`${r.label} target %`} suffix="%" value={r.targetPct} onChange={(v) => setTarget(r.key, Math.min(100, v))} />
                  </td>
                  <td className={`px-2 py-2 text-right ${r.variancePp === null ? '' : Math.abs(r.variancePp) < 1 ? 'text-slate-500' : r.variancePp > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-blue-600 dark:text-blue-400'}`}>{signedPp(r.variancePp)}</td>
                  <td className="px-2 py-2 text-right">
                    <div>{f(Math.abs(r.overUnder))}</div>
                    <div className="text-[11px] text-slate-400">{over ? 'overweight' : under ? 'underweight' : 'on target'}</div>
                  </td>
                  <td className="px-2 py-2 text-right font-semibold text-emerald-700 dark:text-emerald-400">{r.buy > 0.005 ? `+${f(r.buy)}` : '—'}</td>
                  <td className="px-4 py-2 text-right sm:px-5">{percent(r.afterPct)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="text-sm font-semibold">
            <tr className="border-t border-slate-200 dark:border-white/10">
              <td className="px-4 pt-3 sm:px-5">Total</td>
              <td className="px-2 pt-3 text-right">{f(plan.rows.reduce((a, r) => a + r.current, 0))}</td>
              <td className={`px-2 pt-3 text-right ${plan.targetsValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>{plan.targetSum.toFixed(1)}%</td>
              <td />
              <td />
              <td className="px-2 pt-3 text-right text-emerald-700 dark:text-emerald-400">{totalBuy > 0 ? `+${f(totalBuy)}` : '—'}</td>
              <td className="px-4 pt-3 text-right text-xs font-normal text-slate-500 sm:px-5">
                {plan.newCash > 0 ? <>Residual drift {plan.remainingDeviation.toFixed(1)} pp</> : ''}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  );
}

