# Price Ledger Pakistan

Price Ledger is a weekly crop and food price tracker for Pakistan. It shows official retail prices by city and commodity, week-to-week changes, and unusual price jumps.

Built by Hafiz Haider Ali ([@Haider7800](https://github.com/Haider7800)), BS AI student and AI Engineer.

![Overview of the Price Ledger, showing national staple prices for the week ended 17 December 2026](docs/overview.png)

A short walkthrough video is in [docs/price-ledger-walkthrough.webm](docs/price-ledger-walkthrough.webm).

The app is a standard Next.js site. It reads a committed JSON snapshot. It does not write files while it runs, so it can deploy on Vercel.

Live app: [pakistan-price-tracker.vercel.app](https://pakistan-price-tracker.vercel.app)

## The problem

Food prices in Pakistan can change quickly. The official weekly tables are published as Excel files. This project turns those tables into a simple city and commodity view:

- What is the price?
- How did it change?
- Is the change large compared with recent weeks?

## What the app shows

- National average prices for wheat flour, onions, tomatoes, sugar, eggs, and milk in the latest downloaded SPI week.
- A city comparison chart with minimum, average, and maximum prices.
- Spike flags from a fixed rule. A change is flagged when all of these are true:
  - the price moved by at least 8% from the previous published week
  - the two publications are at most 14 days apart
  - either the z-score is at least 2.5 against up to 12 earlier changes, or history is short and the move is at least 12%
- A one-week-ahead forecast check on held-out PBS prices, and a one-month-ahead check on held-out WFP prices.
- A longer monthly WFP series for five markets.

## Data

Full citations, licences, and row counts are in [DATASETS.md](DATASETS.md).

| Source | Coverage in this snapshot | Licence |
| --- | --- | --- |
| [PBS weekly SPI annexures](https://www.pbs.gov.pk/price-statistics/) | 65 weeks, 30 April 2025 to 17 December 2026; 59,670 city-item rows; 59,472 with an average price | PBS open government terms, attribution required |
| [WFP Pakistan food prices on HDX](https://data.humdata.org/dataset/wfp-food-prices-for-pakistan) | 14,430 price rows; 12,212 food retail rows; 15 January 2004 to 15 October 2026 | CC BY-IGO |

No price in this repository was invented. Missing annexure weeks and PBS zero cells stay missing.

## Held-out results

These figures come from `scripts/build_dataset.py` run on the downloaded files.

**PBS national food prices, one week ahead.** Holdout: the last 8 published weeks, 29 October 2026 to 17 December 2026. 256 item-weeks scored.

| Model | MAE (PKR) | RMSE (PKR) | MAPE |
| --- | --- | --- | --- |
| Naive last price | 5.3012 | 17.1206 | 1.6315% |
| Holt | 6.9511 | 18.9484 | 2.5896% |
| 4-week moving average | 10.2089 | 30.6348 | 2.9489% |

**WFP retail food prices, one month ahead.** Holdout: the last 12 months, 15 November 2025 to 15 October 2026. 780 points scored.

| Model | MAE (PKR) | RMSE (PKR) | MAPE |
| --- | --- | --- | --- |
| Naive last price | 8.8151 | 16.3023 | 3.1857% |
| 3-month moving average | 11.9935 | 20.0198 | 4.4440% |
| Holt | 12.5509 | 20.6517 | 4.7449% |

On both slices, the naive forecast had the lowest error. In these windows, the last published price was the stronger short-horizon baseline.

The spike rule flagged 796 changes across the downloaded SPI weeks, including 9 in the week ended 17 December 2026.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

```bash
npm test
npm run build
```

To rebuild the JSON snapshot from the committed raw files:

```bash
python3 -m pip install -r requirements.txt
python3 scripts/build_dataset.py
```

`scripts/download_data.py` downloads the source files listed in the raw manifest again. PBS and HDX may revise files after this snapshot.

## Deploy on Vercel

Use the default Next.js settings:

- Framework: Next.js
- Install command: `npm install`
- Build command: `npm run build`
- Output: Next.js default (`.next`)

```bash
npm run build
npm start
```

The app does not write files at runtime.

## Licence

Application code is MIT. See [LICENSE](LICENSE). Price data stay under the PBS and WFP/HDX terms in [DATASETS.md](DATASETS.md).

Suggested GitHub topics are listed in [TOPICS.txt](TOPICS.txt).
