"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPkr, formatWeek } from "@/lib/format";

export type ChartPoint = {
  label: string;
  [key: string]: string | number | null;
};

const COLORS = ["#0f5c45", "#b0893e", "#9c3b2e", "#245b8a", "#5c4d7a", "#3f6f4a"];

export function PriceChart({
  data,
  series,
}: {
  data: ChartPoint[];
  series: { key: string; name: string }[];
}) {
  return (
    <div className="h-[340px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#e4dccb" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "#5c675f", fontSize: 11 }}
            minTickGap={24}
            tickFormatter={(value: string) => value}
          />
          <YAxis
            tick={{ fill: "#5c675f", fontSize: 11 }}
            width={56}
            tickFormatter={(value: number) => formatPkr(value, 0)}
          />
          <Tooltip
            formatter={(value) =>
              typeof value === "number" ? `${formatPkr(value)} PKR` : "—"
            }
            labelFormatter={(label) => String(label)}
            contentStyle={{
              background: "#fffdf8",
              border: "1px solid #d9d0bf",
              borderRadius: 12,
            }}
          />
          <Legend />
          {series.map((item, index) => (
            <Line
              key={item.key}
              type="monotone"
              dataKey={item.key}
              name={item.name}
              stroke={COLORS[index % COLORS.length]}
              strokeWidth={2.2}
              dot={false}
              connectNulls={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function weekLabel(iso: string): string {
  return formatWeek(iso);
}
