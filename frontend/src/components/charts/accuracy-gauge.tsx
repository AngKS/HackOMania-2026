"use client";

import { RadialBar, RadialBarChart, PolarAngleAxis } from "recharts";
import {
  ChartContainer,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Round } from "@/lib/schemas";

const chartConfig = {
  accuracy: { label: "Platform Accuracy", color: "var(--chart-2)" },
} satisfies ChartConfig;

interface Props {
  rounds: Round[];
}

export function AccuracyGauge({ rounds }: Props) {
  if (rounds.length === 0) return null;

  // Accuracy: rounds where majority vote matched the result
  const correctCount = rounds.filter((r) => {
    if (!r.result) return false;
    const majorityCredible = r.credible_credits >= r.not_credible_credits;
    return (majorityCredible && r.result === "credible") ||
      (!majorityCredible && r.result === "not_credible");
  }).length;

  const accuracy = Math.round((correctCount / rounds.length) * 100);

  const data = [{ name: "accuracy", value: accuracy, fill: "var(--chart-2)" }];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">Platform Accuracy</CardTitle>
      </CardHeader>
      <CardContent className="pb-3 flex flex-col items-center">
        <ChartContainer config={chartConfig} className="h-[200px] w-[200px]">
          <RadialBarChart
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={80}
            barSize={12}
            data={data}
            startAngle={180}
            endAngle={0}
          >
            <PolarAngleAxis
              type="number"
              domain={[0, 100]}
              angleAxisId={0}
              tick={false}
            />
            <RadialBar
              dataKey="value"
              background
              cornerRadius={6}
              fill="var(--chart-2)"
            />
          </RadialBarChart>
        </ChartContainer>
        <div className="text-center -mt-16">
          <p className="text-3xl font-bold font-credit text-foreground">{accuracy}%</p>
          <p className="text-xs text-muted-foreground">
            {correctCount}/{rounds.length} rounds correct
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
