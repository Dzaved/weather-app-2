# Portfolio & Net Worth Allocation Calculator

Privacy-first, 100% client-side allocation calculator (React + TypeScript + Tailwind + Recharts + Lucide). All data lives in `localStorage` — no backend, no accounts.

- **Quick use:** open `standalone.html` in any browser (single self-contained file).
- **Dev:** `npm install && npm run dev`
- **Build:** `npm run build` (→ `dist/`) or `npm run build:single` (→ `dist-single/index.html`)
- **Tests:** `npm test` (calculation logic, edge cases, rebalancer)

## Calculation rules
- Liquid Investable = ETFs/Stocks + Bonds + Precious Metals + Crypto + Investable Cash (jewelry optional-excluded; emergency fund optional-included)
- Real Estate Equity = Σ (market value − linked mortgage); LTV = mortgage ÷ value
- Gross Assets = Liquid + Emergency Fund (+ excluded jewelry) + property market values
- Liabilities = mortgages + other liabilities; Net Worth = Gross Assets − Liabilities
- Percentages are `—` when their base is ≤ 0; negative equity / net worth show warning badges.

## Deploy-new-cash rebalancer
Buys only (no selling). It minimises squared %-point deviation from target after adding the cash ("water-filling"): the most underweight categories are topped up first until each funded category is left with the same residual shortfall.
