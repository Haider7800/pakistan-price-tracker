export type SpiItem = {
  item_no: number;
  item: string;
  unit: string;
  group: string;
  is_food: boolean;
  label_aliases: string[];
};

export type SpiPayload = {
  generated_from: string;
  weeks: string[];
  cities: string[];
  items: SpiItem[];
  avg: (number | null)[][][];
  min: (number | null)[][][];
  max: (number | null)[][][];
};

export type WfpRow = {
  date: string;
  market: string;
  commodity: string;
  unit: string;
  category: string;
  price_pkr: number;
};

export type WfpPayload = {
  markets: string[];
  commodities: string[];
  dates: string[];
  rows: WfpRow[];
};

export type ModelMetrics = {
  n: number;
  mae_pkr: number;
  rmse_pkr: number;
  mape_pct: number;
};

export type MetricsPayload = {
  inventory: {
    built_at_utc: string;
    pbs: {
      annex_files: number;
      weeks: number;
      first_week: string;
      last_week: string;
      cities_including_national: number;
      items: number;
      parsed_rows: number;
      rows_with_average_price: number;
      rows_missing_average_price: number;
      change_rows: number;
      flagged_changes: number;
      latest_week_flagged_changes: number;
      food_items: number;
    };
    wfp: {
      source_price_rows: number;
      food_retail_rows_with_price: number;
      markets_in_price_file: string[];
      commodities_food: string[];
      first_date: string;
      last_date: string;
      distinct_dates: number;
      markets_listed_in_markets_file: number;
    };
    spike_rule: {
      percent_threshold: number;
      zscore_threshold: number;
      fallback_percent_if_short_history: number;
      min_history_for_zscore: number;
      zscore_window: number;
      max_gap_days: number;
      price_field: string;
      zero_prices: string;
    };
  };
  pbs_forecast: {
    task: string;
    series: string;
    holdout_weeks: string[];
    holdout_rule: string;
    min_train_observations: number;
    models: Record<string, string>;
    scored_item_weeks: number;
    items_scored: number;
    metrics: Record<string, ModelMetrics>;
    holt_beats_naive_items: number;
    moving_average_beats_naive_items: number;
    per_item: {
      item: string;
      n: number;
      mae_naive: number;
      mae_moving_average: number;
      mae_holt: number;
    }[];
    latest_week: string;
    latest_forecasts: {
      item: string;
      last_week: string;
      last_price_pkr: number;
      naive_pkr: number;
      moving_average_pkr: number;
      holt_pkr: number;
    }[];
    note: string;
  };
  wfp_forecast: {
    task: string;
    series: string;
    holdout_months: string[];
    holdout_rule: string;
    series_scored: number;
    scored_points: number;
    metrics: Record<string, ModelMetrics>;
    models: Record<string, string>;
  };
};

export type PriceChange = {
  week_end: string;
  previous_week: string;
  gap_days: number;
  city: string;
  item_no: number;
  item: string;
  unit: string;
  previous_avg_pkr: number;
  avg_pkr: number;
  change_pkr: number;
  change_pct: number;
  zscore: number | null;
  history_n: number;
  comparable_week: boolean;
  flagged: boolean;
  flag_reason: "pct_and_zscore" | "pct_fallback_short_history" | null;
};
