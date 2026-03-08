"use client";

import { Bar, BarChart, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Round } from "@/lib/schemas";

const chartConfig = {
  credible_credits: { label: "Credible", color: "var(--chart-2)" },
  not_credible_credits: { label: "Not Credible", color: "var(--chart-1)" },
} satisfies ChartConfig;

interface Props {
  rounds: Round[];
  articleMap: Map<string, { headline: string }>;
}

export function TopRoundsBarChart({ rounds, articleMap }: Props) {
  const topRounds = [...rounds]
    .sort((a, b) => b.total_credits_staked - a.total_credits_staked)
    .slice(0, 5)
    .map((r) => {
      const article = articleMap.get(r.article_id);
      const label = article
        ? article.headline.length > 25
          ? article.headline.slice(0, 25) + "..."
          : article.headline
        : r.round_id.slice(0, 8);
      return {
        label,
        credible_credits: r.credible_credits,
        not_credible_credits: r.not_credible_credits,
      };
    });

  if (topRounds.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">Top Rounds by Pool Size</CardTitle>
      </CardHeader>
      <CardContent className="pb-3">
        <ChartContainer config={chartConfig} className="h-[200px] w-full">
          <BarChart
            data={topRounds}
            layout="vertical"
            margin={{ top: 4, right: 4, bottom: 0, left: 4 }}
          >
            <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
            <YAxis
              type="category"
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10 }}
              width={100}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar
              dataKey="credible_credits"
              stackId="pool"
              fill="var(--chart-2)"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="not_credible_credits"
              stackId="pool"
              fill="var(--chart-1)"
              radius={[0, 4, 4, 0]}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
