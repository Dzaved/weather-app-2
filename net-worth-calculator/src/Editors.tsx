import { useState, type ReactNode } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { equity, ltv } from './calc';
import { money, percent, SYMBOL } from './format';
import { uid } from './state';
import { COLORS, LABELS } from './types';
import type { AppState, Holding, LiquidKey, Liability, MetalForm, Property, SliceKey } from './types';
import { Badge, IconButton, InfoTip, NumberInput, Swatch, TextInput, Toggle } from './ui';

type Set = (fn: (s: AppState) => AppState) => void;

function Section({ title, color, total, tip, children, onAdd, addLabel, defaultOpen = true, badge }: { title: string; color?: string; total: string; tip?: ReactNode; children: ReactNode; onAdd: () => void; addLabel: string; defaultOpen?: boolean; badge?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-slate-100 py-3 last:border-0 dark:border-white/5">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded">
          <ChevronDown size={14} className={`shrink-0 text-slate-400 transition ${open ? '' : '-rotate-90'}`} />
          {color && <Swatch color={color} />}
          <span className="truncate">{title}</span>
        </button>
        {tip}
        {badge}
        <span className="text-sm tabular-nums text-slate-500 dark:text-slate-400">{total}</span>
      </div>
      {open && (
        <div className="mt-2 space-y-2 pl-6">
          {children}
          <button type="button" onClick={onAdd} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-400 dark:hover:bg-blue-500/10">
            <Plus size={13} /> {addLabel}
          </button>
        </div>
      )}
    </div>
  );
}

function HoldingRow({ h, onChange, onDelete, sym, metals }: { h: Holding; onChange: (h: Holding) => void; onDelete: () => void; sym: string; metals?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
      <div className="min-w-0 flex-1 basis-40">
        <TextInput ariaLabel="Item name" placeholder="Name" value={h.name} onChange={(name) => onChange({ ...h, name })} />
      </div>
      {metals && (
        <select
          aria-label="Metal form"
          value={h.metalForm ?? 'bullion'}
          onChange={(e) => onChange({ ...h, metalForm: e.target.value as MetalForm })}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-white/10 dark:bg-[#0f1115]"
        >
          <option value="bullion">Bullion / Coins</option>
          <option value="etf">Metal ETF</option>
          <option value="jewelry">Jewelry</option>
        </select>
      )}
      <NumberInput className="w-32" ariaLabel={`${h.name || 'Item'} value`} prefix={sym} value={h.value} onChange={(value) => onChange({ ...h, value })} />
      <IconButton tone="danger" label={`Delete ${h.name || 'item'}`} onClick={onDelete}>
        <Trash2 size={14} />
      </IconButton>
    </div>
  );
}

const color = (k: SliceKey, dark: boolean) => COLORS[k][dark ? 'dark' : 'light'];

export function Editors({ s, set, dark }: { s: AppState; set: Set; dark: boolean }) {
  const sym = SYMBOL[s.currency];
  const fmt = (v: number) => money(v, s.currency);
  const sum = (xs: { value: number }[]) => xs.reduce((a, b) => a + (b.value || 0), 0);

  const updHolding = (k: LiquidKey, id: string, h: Holding) =>
    set((st) => ({ ...st, holdings: { ...st.holdings, [k]: st.holdings[k].map((x) => (x.id === id ? h : x)) } }));
  const delHolding = (k: LiquidKey, id: string) =>
    set((st) => ({ ...st, holdings: { ...st.holdings, [k]: st.holdings[k].filter((x) => x.id !== id) } }));
  const addHolding = (k: LiquidKey) =>
    set((st) => ({ ...st, holdings: { ...st.holdings, [k]: [...st.holdings[k], { id: uid(), name: '', value: 0, ...(k === 'metals' ? { metalForm: 'bullion' as const } : {}) }] } }));

  const updProp = (id: string, p: Partial<Property>) => set((st) => ({ ...st, properties: st.properties.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const addProp = (kind: Property['kind']) =>
    set((st) => ({ ...st, properties: [...st.properties, { id: uid(), name: kind === 'primary' ? 'Home' : 'Investment property', kind, marketValue: 0, mortgage: 0, includeInAllInvestments: true }] }));

  const updLiab = (id: string, l: Liability) => set((st) => ({ ...st, liabilities: st.liabilities.map((x) => (x.id === id ? l : x)) }));

  const metalsNote = s.holdings.metals.some((h) => h.metalForm === 'jewelry');

  const liquidSections: { k: LiquidKey; tip?: ReactNode }[] = [
    { k: 'equities' },
    { k: 'bonds' },
    { k: 'crypto' },
    { k: 'metals', tip: <InfoTip>Tag each holding as physical bullion/coins, a metal ETF/ETC, or personal jewelry. Jewelry is hard to sell at melt value, so you can keep it out of investable totals (it still counts toward net worth).</InfoTip> },
    { k: 'investCash', tip: <InfoTip>Cash you have set aside specifically to invest (e.g. sitting in a brokerage account). Keep your emergency savings in the Emergency Fund section instead.</InfoTip> },
  ];

  const propertySection = (kind: Property['kind']) => {
    const list = s.properties.filter((p) => p.kind === kind);
    const key: SliceKey = kind === 'primary' ? 'primaryHome' : 'investProp';
    const total = list.reduce((a, p) => a + equity(p), 0);
    return (
      <Section
        title={kind === 'primary' ? 'Primary Residence' : 'Investment Property / Land'}
        color={color(key, dark)}
        total={fmt(total)}
        addLabel={kind === 'primary' ? 'Add residence' : 'Add property / land'}
        onAdd={() => addProp(kind)}
        badge={total < 0 ? <Badge tone="danger">Negative equity</Badge> : undefined}
        tip={
          <InfoTip>
            Only your <b>net equity</b> (market value − remaining loan) is yours. A €400k home with a €300k mortgage adds €100k to net worth, not €400k — the bank owns the rest. Using gross value would overstate wealth and shrink every other allocation %.
          </InfoTip>
        }
      >
        {list.length === 0 && <p className="text-xs text-slate-400">No properties yet.</p>}
        {list.map((p) => {
          const eq = equity(p);
          const l = ltv(p);
          return (
            <div key={p.id} className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-white/5 dark:bg-white/[0.02]">
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <TextInput ariaLabel="Property name" value={p.name} onChange={(name) => updProp(p.id, { name })} />
                </div>
                <IconButton tone="danger" label={`Delete ${p.name}`} onClick={() => set((st) => ({ ...st, properties: st.properties.filter((x) => x.id !== p.id) }))}>
                  <Trash2 size={14} />
                </IconButton>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">
                  Estimated Market Value
                  <NumberInput className="mt-1" ariaLabel={`${p.name} market value`} prefix={sym} value={p.marketValue} onChange={(marketValue) => updProp(p.id, { marketValue })} />
                </label>
                <label className="text-[11px] text-slate-500 dark:text-slate-400">
                  {kind === 'primary' ? 'Remaining Mortgage Balance' : 'Remaining Loan Balance'}
                  <NumberInput className="mt-1" ariaLabel={`${p.name} loan balance`} prefix={sym} value={p.mortgage} onChange={(mortgage) => updProp(p.id, { mortgage })} />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                <span>
                  <span className="text-slate-500 dark:text-slate-400">{kind === 'primary' ? 'Home' : 'Property'} Equity </span>
                  <b className={eq < 0 ? 'text-red-600 dark:text-red-400' : ''}>{fmt(eq)}</b>
                </span>
                <span>
                  <span className="text-slate-500 dark:text-slate-400">LTV </span>
                  <b>{percent(l)}</b>
                </span>
                {eq < 0 && <Badge tone="danger">Underwater</Badge>}
                {l !== null && l > 80 && eq >= 0 && <Badge tone="warn">High LTV</Badge>}
              </div>
              {kind === 'investment' && (
                <Toggle checked={p.includeInAllInvestments} onChange={(v) => updProp(p.id, { includeInAllInvestments: v })} label='Show equity in "All Investments" view' />
              )}
            </div>
          );
        })}
      </Section>
    );
  };

  return (
    <div>
      <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">A · Liquid Investable Assets</h3>
      {liquidSections.map(({ k, tip }) => (
        <Section
          key={k}
          title={LABELS[k]}
          color={color(k, dark)}
          total={fmt(sum(s.holdings[k].filter((h) => !(k === 'metals' && s.settings.excludeJewelry && h.metalForm === 'jewelry'))))}
          tip={tip}
          addLabel="Add holding"
          onAdd={() => addHolding(k)}
        >
          {s.holdings[k].length === 0 && <p className="text-xs text-slate-400">No holdings yet.</p>}
          {s.holdings[k].map((h) => (
            <HoldingRow key={h.id} h={h} sym={sym} metals={k === 'metals'} onChange={(nh) => updHolding(k, h.id, nh)} onDelete={() => delHolding(k, h.id)} />
          ))}
          {k === 'metals' && (
            <Toggle
              checked={s.settings.excludeJewelry}
              onChange={(v) => set((st) => ({ ...st, settings: { ...st.settings, excludeJewelry: v } }))}
              label="Exclude personal jewelry from investable totals"
              hint={metalsNote ? undefined : <span className="text-slate-400">(no jewelry tagged)</span>}
            />
          )}
        </Section>
      ))}

      <h3 className="mb-1 mt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">B · Cash Reserves</h3>
      <Section
        title={LABELS.emergency}
        color={color('emergency', dark)}
        total={fmt(sum(s.emergencyFund))}
        addLabel="Add account"
        onAdd={() => set((st) => ({ ...st, emergencyFund: [...st.emergencyFund, { id: uid(), name: '', value: 0 }] }))}
        tip={
          <InfoTip>
            Your emergency fund (typically 3–6 months of expenses) is insurance, not an investment: it must stay safe and instantly available. Counting it as investable would make your portfolio look more conservative than it is and mis-size positions like gold or crypto.
          </InfoTip>
        }
      >
        {s.emergencyFund.length === 0 && <p className="text-xs text-slate-400">No accounts yet.</p>}
        {s.emergencyFund.map((h) => (
          <HoldingRow
            key={h.id}
            h={h}
            sym={sym}
            onChange={(nh) => set((st) => ({ ...st, emergencyFund: st.emergencyFund.map((x) => (x.id === h.id ? nh : x)) }))}
            onDelete={() => set((st) => ({ ...st, emergencyFund: st.emergencyFund.filter((x) => x.id !== h.id) }))}
          />
        ))}
        <Toggle
          checked={s.settings.includeEmergencyInLiquid}
          onChange={(v) => set((st) => ({ ...st, settings: { ...st.settings, includeEmergencyInLiquid: v } }))}
          label="Include emergency fund in Liquid Investable %"
        />
      </Section>

      <h3 className="mb-1 mt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">C · Real Estate, Land &amp; Mortgages</h3>
      {propertySection('primary')}
      {propertySection('investment')}

      <h3 className="mb-1 mt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">D · Other Liabilities</h3>
      <Section
        title="Loans, car finance & credit cards"
        total={fmt(-s.liabilities.reduce((a, l) => a + (l.balance || 0), 0))}
        addLabel="Add liability"
        onAdd={() => set((st) => ({ ...st, liabilities: [...st.liabilities, { id: uid(), name: '', balance: 0 }] }))}
      >
        {s.liabilities.length === 0 && <p className="text-xs text-slate-400">No other debts.</p>}
        {s.liabilities.map((l) => (
          <HoldingRow
            key={l.id}
            h={{ id: l.id, name: l.name, value: l.balance }}
            sym={sym}
            onChange={(h) => updLiab(l.id, { ...l, name: h.name, balance: h.value })}
            onDelete={() => set((st) => ({ ...st, liabilities: st.liabilities.filter((x) => x.id !== l.id) }))}
          />
        ))}
      </Section>
    </div>
  );
}
