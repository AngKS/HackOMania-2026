"use client";

import { Bar, BarChart, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CreditTransaction } from "@/lib/schemas";

const chartConfig = {
  amount: { label: "Credits Staked", color: "var(--chart-2)" },
} satisfies ChartConfig;

interface Props {
  transactions: CreditTransaction[];
}

export function StakesBarChart({ transactions }: Props) {
  const stakes = transactions
    .filter((t) => t.reason === "STAKE")
    .slice(0, 10)
    .map((t, i) => ({
      label: `#${i + 1}`,
      amount: Math.abs(t.amount),
      fill:
        t.round_id
          ? "var(--chart-2)"
          : "var(--chart-1)",
    }));

  if (stakes.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Recent Stakes</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground text-center py-6">
            No stakes placed yet
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">Recent Stakes</CardTitle>
      </CardHeader>
      <CardContent className="pb-3">
        <ChartContainer config={chartConfig} className="h-[200px] w-full">
          <BarChart data={stakes} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10 }}
              width={40}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="amount" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
