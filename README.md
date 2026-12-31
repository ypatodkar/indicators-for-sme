# CostSignal — India SME economic indicators

An interactive, dependency-free dashboard inspired by the BMCC research paper *Beyond the Inflation Numbers: Can Economic Indicators Help Businesses Anticipate Rising Costs?*

## Run locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. No API key or frontend build step required.

## Data pipeline

```sh
python3 scripts/collect.py --months 4
python3 -m unittest discover -s scripts -p 'test_*.py'
node --test
node scripts/build.js
```

The GitHub Actions workflow refreshes publisher data once per day (10:23 UTC), or manually under **Actions → Refresh economic indicators → Run workflow**. It commits the snapshot only when data or source status changes. Use the manual `months` input for deeper backfill (up to 36 months; CPI components start in January 2026, so asking for earlier months marks them as failed). The default refresh revisits four completed months of components to capture revisions. The initial history is intentionally limited to the newest comparable base years and a targeted component backfill.

| Indicator | Publisher | Method |
|---|---|---|
| CPI, food, transport | [MoSPI CPI, base 2024](https://esankhyiki.mospi.gov.in/macroindicators?product=cpi&tab=api) | All-India combined, published YoY inflation |
| WPI, fuel & power, primary, manufactured | [MoSPI WPI, base 2022–23](https://esankhyiki.mospi.gov.in/macroindicators?product=wpi&tab=api) | Same-month prior-year index comparison; calculated from rounded indices, may differ slightly from published inflation |
| USD/INR | [Federal Reserve H.10 via FRED](https://fred.stlouisfed.org/series/DEXINUS) | Last available daily quote per month |
| Brent crude | [EIA via FRED](https://fred.stlouisfed.org/series/DCOILBRENTEU) | Last available daily spot price per month |
| Repo | [BIS policy rate / RBI](https://data.bis.org/topics/CBPOL/BIS%2CWS_CBPOL%2C1.0/D.IN) | Last available daily rate per month |

No paid data credentials are needed for these public downloads. Check publisher terms before commercial redistribution. Rates are not real-time quotes. The pipeline preserves previously retrieved observations when a source fails, and shows the last reference date and status. It never guesses missing figures. Paper observations are identified separately, and local user imports can override the shared snapshot. Business priorities are illustrative heuristics, not validated forecasts.

## Deploy on Vercel

1. Import the GitHub repository into a Vercel project using the **Other** framework preset and root directory `.`.
2. The checked-in `vercel.json` builds the static dashboard into `dist/`. No environment variables or database are required.
3. To redeploy automatically on bot-generated data commits in a private repository, create a **main** branch Deploy Hook in the Vercel project Git settings and save its URL as the GitHub Actions repository secret `VERCEL_DEPLOY_HOOK`. Do not put the URL in source code. The workflow calls the hook only when a data commit is pushed. Vercel may otherwise reject bot-authored commits.
4. Trigger the refresh workflow to test the complete pipeline.

## Pages

**`index.html` — price tracker (home page).** Simple charts for small-business owners, in English and Hindi, built around the paper's advice to start with three indicators: wholesale prices, fuel and retail prices. `tracker-data.js` picks the figures out of `data/indicators.json`; `tracker.js` draws them. The headline, chart, markers, bars and next release dates all follow the data file, so nothing needs editing when new figures arrive. Only the snack-maker example is fixed: it is Table 6 of the paper.

**`details.html` — detailed dashboard.** Business profiles, sector watchlists, directional signals, source freshness, historical charts, adjustable cost-impact simulator, CSV imports/exports and browser-local preferences. CSV schema is `month,indicator,value` (YYYY-MM). The project is an early-warning dashboard, not a forecasting model or investment tool.
