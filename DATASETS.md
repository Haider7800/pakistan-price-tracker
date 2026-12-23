# Datasets

This project uses two public price sources. Prices shown in the app are copied from the downloaded files. Percent changes, z-scores, and forecast errors are derived from those prices and are labeled as such.

Download date for the snapshot committed here: 23 December 2026.

## 1. Pakistan Bureau of Statistics — weekly Sensitive Price Indicator

| Field | Value |
| --- | --- |
| Publisher | Pakistan Bureau of Statistics (PBS) |
| Product | Weekly Sensitive Price Indicator (SPI), Appendix-A consumer prices of essential items |
| Source page | https://www.pbs.gov.pk/price-statistics/ |
| Files | Official weekly annexure Excel workbooks listed in `data/raw/pbs-spi/MANIFEST.json` |
| Example file | https://www.pbs.gov.pk/wp-content/uploads/2020/07/Annex_17.12.2026.xlsx |
| Licence | PBS open government terms for aggregate tables: copying, adaptation, and reuse with attribution. See https://www.pbs.gov.pk/data-dissemination/ |
| Attribution | Pakistan Bureau of Statistics, weekly SPI annexures. This project rearranges those tables and is not an official PBS release. |

### What was downloaded

65 weekly annexure workbooks were downloaded. Each workbook has the same Appendix-A layout: 51 items, 17 cities, and a national average, with minimum, average, and maximum prices.

| Measure | Count |
| --- | --- |
| Annexure files | 65 |
| Weeks | 65 |
| First week ended | 30 April 2025 |
| Last week ended | 17 December 2026 |
| Cities, plus national average | 18 |
| Items | 51 |
| Parsed city-item rows | 59,670 |
| Rows with an average price | 59,472 |
| Rows with no average price | 198 |

PBS annexures use `0` when a city price was not collected. Those zeros are stored as missing, not as zero-rupee prices.

The downloaded weeks are not a complete weekly calendar from April 2025 to December 2026. Weeks whose Excel annexure could not be found at a stable PBS URL are omitted. The app does not interpolate those gaps.

Item 42 is labeled `Gas Charges upto 3.3719 MMBTU` in earlier weeks and `Gas Charges for Q1` in the latest week. Series are keyed by item number.

### Licence note

The PBS dissemination page states that Tier 1 and Tier 2 products carry a standard open government licence permitting copying, adaptation, and commercial or non-commercial reuse with attribution. Users should acknowledge PBS, identify changes, and not imply official endorsement. The older site footer still says “All Rights Reserved”; the dissemination policy is the reuse statement used here.

## 2. World Food Programme — Pakistan food prices on HDX

| Field | Value |
| --- | --- |
| Publisher | World Food Programme, distributed by the Humanitarian Data Exchange |
| Dataset | Pakistan - Food Prices |
| Source page | https://data.humdata.org/dataset/wfp-food-prices-for-pakistan |
| Price file | https://data.humdata.org/dataset/125455ff-c8a8-4f4b-9190-bf0e84559dc7/resource/8cf7a8a2-58a1-4c3f-bafe-f38af68d971b/download/wfp_food_prices_pak.csv |
| Markets file | https://data.humdata.org/dataset/125455ff-c8a8-4f4b-9190-bf0e84559dc7/resource/dfe6237b-7534-4610-af7d-0b7165726193/download/wfp_markets_pak.csv |
| Licence | Creative Commons Attribution for Intergovernmental Organisations (CC BY-IGO) |
| HDX metadata modified | 13 December 2026 |
| Price resource last modified | 22 November 2026 |

### What was downloaded

| Measure | Count |
| --- | --- |
| Price rows in `wfp_food_prices_pak.csv` | 14,430 |
| Food retail rows with a price, used in the long-run view | 12,212 |
| Markets present in the price file | 5: Karachi, Lahore, Multan, Peshawar, Quetta |
| Markets listed in the markets file | 234 |
| Distinct dates in the food retail subset | 274 |
| First food retail date | 15 January 2004 |
| Last food retail date | 15 October 2026 |

Non-food rows (fuel and wages) are kept in the raw CSV and excluded from the long-run food charts and from the WFP forecast evaluation.

The markets file lists more markets than appear in the price observations. The app reports both counts and charts only markets that have prices in the downloaded price file.

## Derived files

| File | Contents |
| --- | --- |
| `data/processed/pbs_spi_weekly_prices.csv` | Long table parsed from the 65 annexures |
| `data/processed/pbs_spi_price_changes.csv` | Week-to-week changes and spike flags |
| `data/processed/metrics.json` | Inventory counts and held-out forecast metrics |
| `public/data/spi.json` | Compact SPI payload used by the web app |
| `public/data/wfp.json` | Food retail WFP rows used by the long-run page |
| `public/data/metrics.json` | Same metrics payload served to the forecast page |

Rebuild the derived files with:

```bash
python3 -m pip install -r requirements.txt
python3 scripts/build_dataset.py
```

## Forecast evaluation

The held-out scores in `data/processed/metrics.json` were computed by `scripts/build_dataset.py` from the downloaded prices.

PBS task: one-week-ahead national average price for food items. The last 8 published weeks (29 October 2026 through 17 December 2026) were held out. 256 item-weeks were scored.

| Model | MAE (PKR) | RMSE (PKR) | MAPE |
| --- | --- | --- | --- |
| Naive last price | 5.3012 | 17.1206 | 1.6315% |
| Holt, alpha 0.4, beta 0.2 | 6.9511 | 18.9484 | 2.5896% |
| 4-week moving average | 10.2089 | 30.6348 | 2.9489% |

WFP task: one-month-ahead retail food price. The last 12 months in the file (15 November 2025 through 15 October 2026) were held out. 780 market-commodity months were scored.

| Model | MAE (PKR) | RMSE (PKR) | MAPE |
| --- | --- | --- | --- |
| Naive last price | 8.8151 | 16.3023 | 3.1857% |
| 3-month moving average | 11.9935 | 20.0198 | 4.4440% |
| Holt, alpha 0.4, beta 0.2 | 12.5509 | 20.6517 | 4.7449% |

On both held-out slices, repeating the last observed price had the lowest mean absolute error.
