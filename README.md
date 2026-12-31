# CostSignal — India SME economic indicators

An interactive, dependency-free dashboard inspired by the BMCC research paper *Beyond the Inflation Numbers: Can Economic Indicators Help Businesses Anticipate Rising Costs?*

## Run locally

Serve this directory using Python:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. No API key or build step required.

## What it does

- Business profiles for manufacturing, retail, food and hospitality, technology, logistics, construction, and other sectors; with micro, small, medium and early-stage startup guidance.
- Industry-prioritised watchlists, latest readings, comparison with prior observation, historical WPI/CPI/fuel chart and links to source publishers.
- Editable monthly cost-impact simulator. The user explicitly chooses cost shares and cost shocks; we do not equate CPI to firm-level costs.
- CSV import/export, locally saved business profile and imported observations, and reset to seed data.

## Data and limitations

The seed dataset is transcribed from the supplied 2026 research paper (Tables 1–5 and Sections 7.5–7.6), not independently verified. It is a historical snapshot, **not a live API feed**. Missing observations remain missing. Industry priorities and scale recommendations are illustrative heuristics, not findings validated by the paper's sample or prediction model. The project does not promise a particular lead time.

Get fresh monthly readings from the publishers linked in the dashboard. Import CSV in the format `month,indicator,value` using YYYY-MM, with numeric values. Each indicator uses a consistent unit; rates are percentages, USD/INR is INR per dollar and crude is USD per barrel with a consistent benchmark. A matching month/indicator replaces the existing record. Browser storage persists imports locally; export to keep a backup. No data is transmitted to a server.

## Test

```sh
node --test model.test.js
```

Static files can be served by any static host. No private repository content is published automatically.
