import { useEffect, useId, useState, type ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';

export function Card({ title, icon, actions, children, className = '' }: { title?: ReactNode; icon?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-[#171a21] ${className}`}>
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-800 dark:text-slate-100">
            {icon && <span className="text-slate-400">{icon}</span>}
            {title}
          </h2>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

/** Accessible hover/focus tooltip explaining a concept inline. */
export function InfoTip({ children, label = 'More info' }: { children: ReactNode; label?: string }) {
  const id = useId();
  return (
    <span className="group relative inline-flex align-middle">
      <button type="button" aria-label={label} aria-describedby={id} className="rounded-full p-0.5 text-slate-400 hover:text-slate-600 focus:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:text-slate-200">
        <Info size={14} />
      </button>
      <span role="tooltip" id={id} className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-60 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg bg-slate-900 px-3 py-2 text-xs font-normal leading-relaxed text-slate-100 shadow-lg group-hover:block group-focus-within:block dark:bg-slate-700">
        {children}
      </span>
    </span>
  );
}

export function Badge({ tone = 'warn', children }: { tone?: 'warn' | 'danger' | 'ok' | 'neutral'; children: ReactNode }) {
  const cls = {
    warn: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
    danger: 'bg-red-100 text-red-700 dark:bg-red-400/15 dark:text-red-300',
    ok: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300',
    neutral: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>
      {(tone === 'warn' || tone === 'danger') && <AlertTriangle size={11} aria-hidden />}
      {children}
    </span>
  );
}

const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm tabular-nums outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-[#0f1115]';

/** Numeric input that keeps the raw text while typing (so "1." or "" don't jump). */
export function NumberInput({ value, onChange, prefix, suffix, ariaLabel, className = '', min = 0 }: { value: number; onChange: (v: number) => void; prefix?: string; suffix?: string; ariaLabel: string; className?: string; min?: number }) {
  const [text, setText] = useState(value ? String(value) : '');
  useEffect(() => {
    const parsed = parseFloat(text.replace(',', '.'));
    if ((Number.isFinite(parsed) ? parsed : 0) !== value) setText(value ? String(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className={`relative ${className}`}>
      {prefix && <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-xs text-slate-400">{prefix}</span>}
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        className={`${inputCls} text-right ${prefix ? (prefix.length > 1 ? 'pl-10' : 'pl-6') : ''} ${suffix ? 'pr-7' : ''}`}
        value={text}
        placeholder="0"
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,-]/g, '');
          setText(t);
          const v = parseFloat(t.replace(',', '.'));
          onChange(Number.isFinite(v) ? Math.max(min, v) : 0);
        }}
      />
      {suffix && <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-slate-400">{suffix}</span>}
    </div>
  );
}

export function TextInput({ value, onChange, ariaLabel, placeholder }: { value: string; onChange: (v: string) => void; ariaLabel: string; placeholder?: string }) {
  return <input type="text" aria-label={ariaLabel} placeholder={placeholder} className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} />;
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-4 w-7 rounded-full bg-slate-300 transition peer-checked:bg-blue-600 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500/40 dark:bg-white/20" />
        <span className="absolute left-0.5 top-0.5 h-3 w-3 rounded-full bg-white shadow transition peer-checked:translate-x-3" />
      </span>
      <span>
        {label}
        {hint && <span className="ml-1">{hint}</span>}
      </span>
    </label>
  );
}

export function IconButton({ onClick, label, children, tone = 'default' }: { onClick: () => void; label: string; children: ReactNode; tone?: 'default' | 'danger' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`rounded-md p-1.5 text-slate-400 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${tone === 'danger' ? 'hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10' : 'hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-slate-200'}`}
    >
      {children}
    </button>
  );
}

export function Button({ onClick, children, variant = 'secondary', title }: { onClick?: () => void; children: ReactNode; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; title?: string }) {
  const cls = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700',
    secondary: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-[#171a21] dark:text-slate-200 dark:hover:bg-white/5',
    ghost: 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10',
    danger: 'border border-red-200 bg-white text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:bg-transparent dark:text-red-400 dark:hover:bg-red-500/10',
  }[variant];
  return (
    <button type="button" title={title} onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${cls}`}>
      {children}
    </button>
  );
}

export const Swatch = ({ color }: { color: string }) => <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} />;
