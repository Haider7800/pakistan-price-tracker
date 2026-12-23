#!/usr/bin/env python3
"""Parse downloaded PBS SPI annexures and WFP/HDX prices, then evaluate a forecast.

Every price written by this script is copied from a source file that was
downloaded into data/raw. Derived fields (percent change, z-score, forecast
error) are computed from those prices and written to data/processed and
public/data.
"""

from __future__ import annotations

import csv
import json
import math
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
RAW_PBS = ROOT / "data" / "raw" / "pbs-spi"
RAW_WFP = ROOT / "data" / "raw" / "wfp"
PROCESSED = ROOT / "data" / "processed"
PUBLIC = ROOT / "public" / "data"

CITIES = [
    "Islamabad",
    "Rawalpindi",
    "Gujranwala",
    "Sialkot",
    "Lahore",
    "Faisalabad",
    "Sargodha",
    "Multan",
    "Bahawalpur",
    "Karachi",
    "Hyderabad",
    "Sukkur",
    "Larkana",
    "Peshawar",
    "Bannu",
    "Quetta",
    "Khuzdar",
]
NATIONAL = "National Average"

# Item groups used only for navigation. Names and units come from the annexures.
FOOD_GROUPS = {
    "Wheat Flour Bag": "Staples",
    "Rice Basmati Broken (Average Quality)": "Staples",
    "Rice IRRI-6/9 (Sindh/Punjab)": "Staples",
    "Bread plain (Small Size)": "Staples",
    "Beef with Bone (Average Quality)": "Meat and dairy",
    "Mutton (Average Quality)": "Meat and dairy",
    "Chicken Farm Broiler (Live)": "Meat and dairy",
    "Milk fresh (Un-boiled)": "Meat and dairy",
    "Curd (Dahi) Loose": "Meat and dairy",
    "Powdered Milk NIDO 390 gm Polybag": "Meat and dairy",
    "Eggs Hen (Farm)": "Meat and dairy",
    "Mustard Oil (Average Quality)": "Oils and fats",
    "Cooking Oil DALDA or Other Similar Brand (SN), 5 Litre Tin": "Oils and fats",
    "Vegetable Ghee DALDA/HABIB 2.5 kg Tin": "Oils and fats",
    "Vegetable Ghee DALDA/HABIB or Other superior Quality 1 kg Pouch": "Oils and fats",
    "Bananas (Kela) Local": "Fruit and vegetables",
    "Pulse Masoor (Washed)": "Pulses",
    "Pulse Moong (Washed)": "Pulses",
    "Pulse Mash (Washed)": "Pulses",
    "Pulse Gram": "Pulses",
    "Potatoes": "Fruit and vegetables",
    "Onions": "Fruit and vegetables",
    "Tomatoes": "Fruit and vegetables",
    "Sugar Refined": "Staples",
    "Gur (Average Quality)": "Staples",
    "Salt Powdered (NATIONAL/SHAN) 800 gm Packet": "Kitchen staples",
    "Chilies Powder NATIONAL 200 gm Packet": "Kitchen staples",
    "Garlic (Lehsun)": "Fruit and vegetables",
    "Tea Lipton Yellow Label 190 gm Packet": "Kitchen staples",
    "Cooked Beef at Average Hotel": "Prepared food",
    "Cooked Daal at Average Hotel": "Prepared food",
    "Tea Prepared Ordinary": "Prepared food",
}

SPIKE_PCT = 8.0
SPIKE_Z = 2.5
SPIKE_FALLBACK_PCT = 12.0
SPIKE_MIN_HISTORY = 6
SPIKE_WINDOW = 12
SPIKE_MAX_GAP_DAYS = 14

FORECAST_HOLDOUT_WEEKS = 8
FORECAST_MIN_TRAIN = 20
HOLT_ALPHA = 0.4
HOLT_BETA = 0.2
MA_WINDOW = 4


def parse_number(value):
    if value is None:
        return None
    if isinstance(value, str):
        text = value.strip()
        if text == "" or text.upper() in {"N.A.", "NA", "N/A", "-"}:
            return None
        try:
            value = float(text.replace(",", ""))
        except ValueError:
            return None
    if isinstance(value, (int, float)):
        if isinstance(value, float) and math.isnan(value):
            return None
        # PBS annexures use 0 when a city price was not collected.
        if float(value) == 0:
            return None
        return float(value)
    return None


def parse_week_date(text: str) -> str | None:
    match = re.search(r"(\d{1,2})-(\d{1,2})-(\d{4})", text or "")
    if not match:
        return None
    day, month, year = (int(match.group(1)), int(match.group(2)), int(match.group(3)))
    return datetime(year, month, day).date().isoformat()


def city_columns(header_row) -> list[tuple[str, int]]:
    found = []
    for idx, cell in enumerate(header_row):
        if not isinstance(cell, str):
            continue
        match = re.match(r"^(.+?)\s*\((\d{2})\)$", cell.strip())
        if match:
            found.append((match.group(1).strip(), idx))
        elif cell.strip() == "National Average":
            found.append((NATIONAL, idx))
    return found


def parse_annex(path: Path) -> tuple[str, list[dict]]:
    wb = openpyxl.load_workbook(path, data_only=True)
    if "Appendix-A" not in wb.sheetnames:
        raise RuntimeError(f"{path.name}: Appendix-A sheet missing")
    ws = wb["Appendix-A"]
    rows = list(ws.iter_rows(values_only=True))

    week = None
    for row in rows:
        for cell in row:
            if isinstance(cell, str) and cell.startswith("PRICES ON"):
                week = parse_week_date(cell)
                break
        if week:
            break
    if not week:
        raise RuntimeError(f"{path.name}: week date not found")

    records = []
    current_cities: list[tuple[str, int]] = []
    for row in rows:
        cities = city_columns(row)
        if cities:
            current_cities = cities
            continue
        if not current_cities:
            continue
        if not (isinstance(row[0], (int, float)) and isinstance(row[1], str)):
            continue
        item_no = int(row[0])
        if item_no < 1 or item_no > 51:
            continue
        item = row[1].strip()
        unit = str(row[2]).strip() if row[2] is not None else ""
        for city, start in current_cities:
            # City blocks store MIN, AVG, MAX in three consecutive columns.
            min_p = parse_number(row[start] if start < len(row) else None)
            avg_p = parse_number(row[start + 1] if start + 1 < len(row) else None)
            max_p = parse_number(row[start + 2] if start + 2 < len(row) else None)
            records.append(
                {
                    "week_end": week,
                    "city": city,
                    "item_no": item_no,
                    "item": item,
                    "unit": unit,
                    "min_pkr": min_p,
                    "avg_pkr": avg_p,
                    "max_pkr": max_p,
                    "source_file": path.name,
                }
            )
    if len(records) != 51 * 18:
        raise RuntimeError(
            f"{path.name}: expected {51 * 18} city-item rows, got {len(records)}"
        )
    return week, records


def pct_change(current: float, previous: float) -> float | None:
    if previous == 0:
        return None
    return (current - previous) / previous * 100.0


def zscore(value: float, history: list[float]) -> float | None:
    if len(history) < 2:
        return None
    mean = sum(history) / len(history)
    var = sum((x - mean) ** 2 for x in history) / (len(history) - 1)
    if var <= 0:
        return None
    return (value - mean) / math.sqrt(var)


def days_between(a: str, b: str) -> int:
    da = datetime.fromisoformat(a).date()
    db = datetime.fromisoformat(b).date()
    return abs((da - db).days)


def holt_forecast(series: list[float], alpha: float, beta: float) -> float:
    """One-step Holt linear forecast from a training series. Uses only past values."""
    level = series[0]
    trend = series[1] - series[0] if len(series) > 1 else 0.0
    for value in series[1:]:
        prev_level = level
        level = alpha * value + (1 - alpha) * (level + trend)
        trend = beta * (level - prev_level) + (1 - beta) * trend
    return level + trend


def moving_average(series: list[float], window: int) -> float:
    chunk = series[-window:]
    return sum(chunk) / len(chunk)


def evaluate_forecasts(national_by_item: dict[str, list[tuple[str, float]]]) -> dict:
    """Walk-forward one-week-ahead evaluation on the last published weeks.

    Holdout weeks are the last FORECAST_HOLDOUT_WEEKS weeks that appear in the
    national-average panel. A series is scored only when the held-out price and
    enough earlier prices are present. No held-out price is used to fit a model.
    """
    all_weeks = sorted({week for points in national_by_item.values() for week, _ in points})
    holdout = all_weeks[-FORECAST_HOLDOUT_WEEKS:]
    holdout_set = set(holdout)

    model_errors = {"naive": [], "moving_average": [], "holt": []}
    model_apes = {"naive": [], "moving_average": [], "holt": []}
    per_item = []
    scored_points = 0

    for item, points in sorted(national_by_item.items()):
        by_week = {week: price for week, price in points}
        item_abs = {"naive": [], "moving_average": [], "holt": []}
        for week in holdout:
            actual = by_week.get(week)
            if actual is None:
                continue
            history = [price for w, price in points if w < week]
            if len(history) < FORECAST_MIN_TRAIN:
                continue
            preds = {
                "naive": history[-1],
                "moving_average": moving_average(history, MA_WINDOW),
                "holt": holt_forecast(history, HOLT_ALPHA, HOLT_BETA),
            }
            scored_points += 1
            for name, pred in preds.items():
                err = abs(pred - actual)
                model_errors[name].append(err)
                item_abs[name].append(err)
                if actual != 0:
                    model_apes[name].append(abs(pred - actual) / abs(actual) * 100.0)
        if item_abs["naive"]:
            per_item.append(
                {
                    "item": item,
                    "n": len(item_abs["naive"]),
                    "mae_naive": round(sum(item_abs["naive"]) / len(item_abs["naive"]), 4),
                    "mae_moving_average": round(
                        sum(item_abs["moving_average"]) / len(item_abs["moving_average"]), 4
                    ),
                    "mae_holt": round(sum(item_abs["holt"]) / len(item_abs["holt"]), 4),
                }
            )

    def summarize(name: str) -> dict:
        errs = model_errors[name]
        apes = model_apes[name]
        if not errs:
            raise RuntimeError(f"no scored forecast points for {name}")
        mae = sum(errs) / len(errs)
        rmse = math.sqrt(sum(e * e for e in errs) / len(errs))
        mape = sum(apes) / len(apes)
        return {
            "n": len(errs),
            "mae_pkr": round(mae, 4),
            "rmse_pkr": round(rmse, 4),
            "mape_pct": round(mape, 4),
        }

    summary = {name: summarize(name) for name in model_errors}
    holt_wins = sum(1 for row in per_item if row["mae_holt"] < row["mae_naive"])
    ma_wins = sum(1 for row in per_item if row["mae_moving_average"] < row["mae_naive"])

    # Latest one-week-ahead forecasts, trained on every available national price.
    latest_forecasts = []
    latest_week = all_weeks[-1]
    for item, points in sorted(national_by_item.items()):
        history = [price for _, price in points]
        if len(history) < FORECAST_MIN_TRAIN:
            continue
        latest_forecasts.append(
            {
                "item": item,
                "last_week": points[-1][0],
                "last_price_pkr": round(points[-1][1], 4),
                "naive_pkr": round(history[-1], 4),
                "moving_average_pkr": round(moving_average(history, MA_WINDOW), 4),
                "holt_pkr": round(holt_forecast(history, HOLT_ALPHA, HOLT_BETA), 4),
            }
        )

    return {
        "task": "one_week_ahead_national_average_price",
        "series": "PBS SPI national average retail prices for food items",
        "holdout_weeks": holdout,
        "holdout_rule": (
            f"The last {FORECAST_HOLDOUT_WEEKS} published weeks in the downloaded "
            "annexures are held out. Each forecast uses only prices from earlier weeks."
        ),
        "min_train_observations": FORECAST_MIN_TRAIN,
        "models": {
            "naive": "Predict the last observed national average price.",
            "moving_average": f"Predict the mean of the last {MA_WINDOW} observed national average prices.",
            "holt": (
                f"Holt linear exponential smoothing with fixed alpha={HOLT_ALPHA} "
                f"and beta={HOLT_BETA}, fit only on earlier observations."
            ),
        },
        "scored_item_weeks": scored_points,
        "items_scored": len(per_item),
        "metrics": summary,
        "holt_beats_naive_items": holt_wins,
        "moving_average_beats_naive_items": ma_wins,
        "per_item": per_item,
        "latest_week": latest_week,
        "latest_forecasts": latest_forecasts,
        "note": (
            "Errors are in Pakistani rupees on the item's published unit. "
            "MAPE averages absolute percentage error across scored item-weeks. "
            "These figures describe this held-out slice only."
        ),
    }


def evaluate_wfp_forecast(path: Path) -> dict:
    """One-month-ahead forecast on WFP retail food prices, last 12 months held out."""
    rows = list(csv.DictReader(path.open()))
    series: dict[tuple[str, str], list[tuple[str, float]]] = defaultdict(list)
    for row in rows:
        if row["category"] == "non-food":
            continue
        if row["pricetype"] != "Retail":
            continue
        price = parse_number(row["price"])
        if price is None:
            continue
        series[(row["market"], row["commodity"])].append((row["date"], price))

    dates = sorted({d for points in series.values() for d, _ in points})
    holdout = dates[-12:]
    errors = {"naive": [], "moving_average": [], "holt": []}
    apes = {"naive": [], "moving_average": [], "holt": []}
    scored = 0
    series_scored = 0

    for key, points in series.items():
        points = sorted(points)
        by_date = {d: p for d, p in points}
        local_n = 0
        for date in holdout:
            actual = by_date.get(date)
            if actual is None:
                continue
            history = [p for d, p in points if d < date]
            if len(history) < 24:
                continue
            preds = {
                "naive": history[-1],
                "moving_average": moving_average(history, 3),
                "holt": holt_forecast(history, HOLT_ALPHA, HOLT_BETA),
            }
            scored += 1
            local_n += 1
            for name, pred in preds.items():
                errors[name].append(abs(pred - actual))
                if actual != 0:
                    apes[name].append(abs(pred - actual) / abs(actual) * 100.0)
        if local_n:
            series_scored += 1

    def summarize(name: str) -> dict:
        errs = errors[name]
        mae = sum(errs) / len(errs)
        rmse = math.sqrt(sum(e * e for e in errs) / len(errs))
        mape = sum(apes[name]) / len(apes[name])
        return {
            "n": len(errs),
            "mae_pkr": round(mae, 4),
            "rmse_pkr": round(rmse, 4),
            "mape_pct": round(mape, 4),
        }

    return {
        "task": "one_month_ahead_retail_price",
        "series": "WFP/HDX Pakistan retail food prices, non-food rows excluded",
        "holdout_months": holdout,
        "holdout_rule": (
            "The last 12 months present in the downloaded WFP price file are held out. "
            "Each forecast uses only earlier months for that market and commodity. "
            "A series needs at least 24 earlier observations."
        ),
        "series_scored": series_scored,
        "scored_points": scored,
        "metrics": {name: summarize(name) for name in errors},
        "models": {
            "naive": "Predict the last observed retail price.",
            "moving_average": "Predict the mean of the last 3 observed monthly prices.",
            "holt": (
                f"Holt linear exponential smoothing with fixed alpha={HOLT_ALPHA} "
                f"and beta={HOLT_BETA}."
            ),
        },
    }


def build_changes(records: list[dict]) -> list[dict]:
    grouped: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for rec in records:
        if rec["avg_pkr"] is None:
            continue
        grouped[(rec["city"], rec["item_no"])].append(rec)

    changes = []
    for (city, item_no), rows in grouped.items():
        rows = sorted(rows, key=lambda r: r["week_end"])
        item = rows[-1]["item"]
        history_pct: list[float] = []
        for i in range(1, len(rows)):
            prev = rows[i - 1]
            cur = rows[i]
            change = pct_change(cur["avg_pkr"], prev["avg_pkr"])
            if change is None:
                continue
            gap = days_between(cur["week_end"], prev["week_end"])
            window = history_pct[-SPIKE_WINDOW:]
            z = zscore(change, window) if len(window) >= 2 else None
            comparable = gap <= SPIKE_MAX_GAP_DAYS
            flagged = False
            reason = None
            if comparable and abs(change) >= SPIKE_PCT:
                if z is not None and len(window) >= SPIKE_MIN_HISTORY and abs(z) >= SPIKE_Z:
                    flagged = True
                    reason = "pct_and_zscore"
                elif len(window) < SPIKE_MIN_HISTORY and abs(change) >= SPIKE_FALLBACK_PCT:
                    flagged = True
                    reason = "pct_fallback_short_history"
            changes.append(
                {
                    "week_end": cur["week_end"],
                    "previous_week": prev["week_end"],
                    "gap_days": gap,
                    "city": city,
                    "item": item,
                    "unit": cur["unit"],
                    "item_no": item_no,
                    "previous_avg_pkr": prev["avg_pkr"],
                    "avg_pkr": cur["avg_pkr"],
                    "change_pkr": round(cur["avg_pkr"] - prev["avg_pkr"], 4),
                    "change_pct": round(change, 4),
                    "zscore": None if z is None else round(z, 4),
                    "history_n": len(window),
                    "comparable_week": comparable,
                    "flagged": flagged,
                    "flag_reason": reason,
                }
            )
            history_pct.append(change)
    return changes


def write_csv(path: Path, rows: list[dict], fieldnames: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        for row in rows:
            writer.writerow({k: row.get(k) for k in fieldnames})


def main() -> None:
    PROCESSED.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)

    annex_files = sorted(RAW_PBS.glob("*.xlsx"))
    if not annex_files:
        raise SystemExit("No PBS annexures found in data/raw/pbs-spi")

    all_records: list[dict] = []
    weeks = []
    parsed_by_week: dict[str, list[dict]] = {}
    for path in annex_files:
        week, records = parse_annex(path)
        weeks.append(week)
        parsed_by_week[week] = records
        all_records.extend(records)

    weeks = sorted(set(weeks))
    if len(weeks) != len(annex_files):
        raise RuntimeError("Duplicate week dates in downloaded annexures")

    # Display names come from the latest week. One PBS label changed over time
    # (item 42). Series are keyed by item number, not by the printed label.
    latest_records = parsed_by_week[weeks[-1]]
    items_seen: dict[int, dict] = {}
    aliases: dict[int, set[str]] = defaultdict(set)
    for rec in all_records:
        aliases[rec["item_no"]].add(rec["item"])
    for rec in latest_records:
        items_seen[rec["item_no"]] = {
            "item_no": rec["item_no"],
            "item": rec["item"],
            "unit": rec["unit"],
            "group": FOOD_GROUPS.get(rec["item"], "Other essentials"),
            "is_food": rec["item"] in FOOD_GROUPS,
            "label_aliases": sorted(aliases[rec["item_no"]]),
        }

    # Stable item order
    items = [items_seen[i] for i in range(1, 52)]
    cities = CITIES + [NATIONAL]

    write_csv(
        PROCESSED / "pbs_spi_weekly_prices.csv",
        sorted(all_records, key=lambda r: (r["week_end"], r["city"], r["item_no"])),
        [
            "week_end",
            "city",
            "item_no",
            "item",
            "unit",
            "min_pkr",
            "avg_pkr",
            "max_pkr",
            "source_file",
        ],
    )

    changes = build_changes(all_records)
    write_csv(
        PROCESSED / "pbs_spi_price_changes.csv",
        sorted(changes, key=lambda r: (r["week_end"], r["city"], r["item_no"])),
        [
            "week_end",
            "previous_week",
            "gap_days",
            "city",
            "item",
            "unit",
            "item_no",
            "previous_avg_pkr",
            "avg_pkr",
            "change_pkr",
            "change_pct",
            "zscore",
            "history_n",
            "comparable_week",
            "flagged",
            "flag_reason",
        ],
    )

    national_food: dict[str, list[tuple[str, float]]] = defaultdict(list)
    for rec in all_records:
        if rec["city"] != NATIONAL or rec["avg_pkr"] is None:
            continue
        if rec["item"] not in FOOD_GROUPS:
            continue
        national_food[rec["item"]].append((rec["week_end"], rec["avg_pkr"]))
    # Food labels were stable across the downloaded weeks; grouping by the
    # printed name is therefore equivalent to grouping by item number.
    for item in national_food:
        national_food[item].sort()

    forecast = evaluate_forecasts(national_food)
    wfp_forecast = evaluate_wfp_forecast(RAW_WFP / "wfp_food_prices_pak.csv")

    observed = sum(1 for r in all_records if r["avg_pkr"] is not None)
    missing = sum(1 for r in all_records if r["avg_pkr"] is None)
    flagged = [c for c in changes if c["flagged"]]
    latest = weeks[-1]
    latest_flags = [c for c in flagged if c["week_end"] == latest]

    # Compact payload for the static app. Null means the annexure reported no price.
    price_index = {(r["week_end"], r["city"], r["item_no"]): r for r in all_records}
    avg_cube = []
    min_cube = []
    max_cube = []
    for week in weeks:
        week_avg, week_min, week_max = [], [], []
        for city in cities:
            city_avg, city_min, city_max = [], [], []
            for item in items:
                rec = price_index[(week, city, item["item_no"])]
                city_avg.append(rec["avg_pkr"])
                city_min.append(rec["min_pkr"])
                city_max.append(rec["max_pkr"])
            week_avg.append(city_avg)
            week_min.append(city_min)
            week_max.append(city_max)
        avg_cube.append(week_avg)
        min_cube.append(week_min)
        max_cube.append(week_max)

    payload = {
        "generated_from": "data/raw/pbs-spi annexures",
        "weeks": weeks,
        "cities": cities,
        "items": items,
        "avg": avg_cube,
        "min": min_cube,
        "max": max_cube,
    }
    (PUBLIC / "spi.json").write_text(json.dumps(payload, separators=(",", ":")))

    # WFP compact series for the long-run view. Food retail only.
    wfp_rows = list(csv.DictReader((RAW_WFP / "wfp_food_prices_pak.csv").open()))
    wfp_food = []
    for row in wfp_rows:
        if row["category"] == "non-food" or row["pricetype"] != "Retail":
            continue
        price = parse_number(row["price"])
        if price is None:
            continue
        wfp_food.append(
            {
                "date": row["date"],
                "market": row["market"],
                "commodity": row["commodity"],
                "unit": row["unit"],
                "category": row["category"],
                "price_pkr": price,
            }
        )
    wfp_markets = sorted({r["market"] for r in wfp_food})
    wfp_commodities = sorted({r["commodity"] for r in wfp_food})
    wfp_dates = sorted({r["date"] for r in wfp_food})
    (PUBLIC / "wfp.json").write_text(
        json.dumps(
            {
                "markets": wfp_markets,
                "commodities": wfp_commodities,
                "dates": wfp_dates,
                "rows": wfp_food,
            },
            separators=(",", ":"),
        )
    )

    inventory = {
        "built_at_utc": datetime.now(timezone.utc).isoformat(),
        "pbs": {
            "annex_files": len(annex_files),
            "weeks": len(weeks),
            "first_week": weeks[0],
            "last_week": weeks[-1],
            "cities_including_national": len(cities),
            "items": len(items),
            "parsed_rows": len(all_records),
            "rows_with_average_price": observed,
            "rows_missing_average_price": missing,
            "change_rows": len(changes),
            "flagged_changes": len(flagged),
            "latest_week_flagged_changes": len(latest_flags),
            "food_items": sum(1 for item in items if item["is_food"]),
        },
        "wfp": {
            "source_price_rows": len(wfp_rows),
            "food_retail_rows_with_price": len(wfp_food),
            "markets_in_price_file": wfp_markets,
            "commodities_food": wfp_commodities,
            "first_date": wfp_dates[0],
            "last_date": wfp_dates[-1],
            "distinct_dates": len(wfp_dates),
            "markets_listed_in_markets_file": sum(
                1 for _ in csv.DictReader((RAW_WFP / "wfp_markets_pak.csv").open())
            ),
        },
        "spike_rule": {
            "percent_threshold": SPIKE_PCT,
            "zscore_threshold": SPIKE_Z,
            "fallback_percent_if_short_history": SPIKE_FALLBACK_PCT,
            "min_history_for_zscore": SPIKE_MIN_HISTORY,
            "zscore_window": SPIKE_WINDOW,
            "max_gap_days": SPIKE_MAX_GAP_DAYS,
            "price_field": "avg_pkr",
            "zero_prices": "PBS annexure zeros are treated as missing, not as free goods.",
        },
    }

    metrics = {
        "inventory": inventory,
        "pbs_forecast": forecast,
        "wfp_forecast": wfp_forecast,
    }
    (PROCESSED / "metrics.json").write_text(json.dumps(metrics, indent=2))
    (PUBLIC / "metrics.json").write_text(json.dumps(metrics, indent=2))
    (PROCESSED / "inventory.json").write_text(json.dumps(inventory, indent=2))

    # Latest flags for a quick audit print.
    print(json.dumps(inventory, indent=2))
    print("PBS forecast metrics:")
    print(json.dumps(forecast["metrics"], indent=2))
    print("WFP forecast metrics:")
    print(json.dumps(wfp_forecast["metrics"], indent=2))
    print("latest flagged", len(latest_flags))
    print("spi.json bytes", (PUBLIC / "spi.json").stat().st_size)
    print("wfp.json bytes", (PUBLIC / "wfp.json").stat().st_size)


if __name__ == "__main__":
    main()
