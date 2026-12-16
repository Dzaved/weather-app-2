import type { BreakdownRow } from './calc';
import type { AppState } from './types';

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

export const exportJson = (s: AppState) =>
  download(`net-worth-backup-${stamp()}.json`, JSON.stringify(s, null, 2), 'application/json');

const csvCell = (v: string | number) => {
  const t = String(v);
  // Quote, and neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(t) && typeof v === 'string' ? `'${t}` : t;
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function exportCsv(rows: BreakdownRow[], currency: string, netWorth: number, liquid: number) {
  const r2 = (x: number | null) => (x === null ? '' : x.toFixed(2));
  const lines = [['Category', 'Item', 'Detail', `Value (${currency})`, '% of Liquid Portfolio', '% of Net Worth']];
  for (const r of rows) {
    lines.push([r.label, '', '', r.value.toFixed(2), r2(r.pctLiquid), r2(r.pctNetWorth)]);
    for (const i of r.items) lines.push([r.label, i.name, i.detail ?? '', i.value.toFixed(2), '', '']);
  }
  lines.push(['Liquid Investable Total', '', '', liquid.toFixed(2), '', '']);
  lines.push(['Total Net Worth', '', '', netWorth.toFixed(2), '', '']);
  download(`net-worth-breakdown-${stamp()}.csv`, lines.map((l) => l.map(csvCell).join(',')).join('\n'), 'text/csv');
}

export function readFile(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(fr.error);
    fr.readAsText(file);
  });
}
