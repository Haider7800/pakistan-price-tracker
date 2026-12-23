"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { buildChanges } from "@/lib/spikes";
import type { MetricsPayload, PriceChange, SpiPayload, WfpPayload } from "@/lib/types";

type Store = {
  spi: SpiPayload | null;
  wfp: WfpPayload | null;
  metrics: MetricsPayload | null;
  changes: PriceChange[];
  error: string | null;
  loading: boolean;
};

const DataContext = createContext<Store | null>(null);

async function readJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load ${url} (${response.status})`);
  }
  return (await response.json()) as T;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [spi, setSpi] = useState<SpiPayload | null>(null);
  const [wfp, setWfp] = useState<WfpPayload | null>(null);
  const [metrics, setMetrics] = useState<MetricsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      readJson<SpiPayload>("/data/spi.json"),
      readJson<WfpPayload>("/data/wfp.json"),
      readJson<MetricsPayload>("/data/metrics.json"),
    ])
      .then(([spiData, wfpData, metricsData]) => {
        if (cancelled) return;
        setSpi(spiData);
        setWfp(wfpData);
        setMetrics(metricsData);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load price data");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const changes = useMemo(() => (spi ? buildChanges(spi) : []), [spi]);

  return (
    <DataContext.Provider value={{ spi, wfp, metrics, changes, error, loading }}>
      {children}
    </DataContext.Provider>
  );
}

export function usePriceData(): Store {
  const value = useContext(DataContext);
  if (!value) throw new Error("usePriceData must be used inside DataProvider");
  return value;
}
