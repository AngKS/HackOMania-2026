"use client";

import { Line, LineChart, ResponsiveContainer } from "recharts";
import type { OddsDataPoint } from "@/lib/schemas";

interface Props {
  data: OddsDataPoint[];
  width?: number;
  height?: number;
}

export function MiniSparkline({ data, width = 60, height = 20 }: Props) {
  if (data.length < 2) return null;

  return (
    <div style={{ width, height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line
            type="monotone"
            dataKey="credible_pct"
            stroke="var(--chart-2)"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
