"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  CircleHelp,
  Globe,
  LayoutGrid,
  Loader2,
  Newspaper,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useArticles, useSources } from "@/lib/queries";
import type { Article } from "@/lib/schemas";
import { cn } from "@/lib/utils";

type BackendSource = {
  source_id: string;
  name: string;
  domain: string;
  logo_url: string | null;
  is_credible: number;
  community_credibility_pct: number | null;
  total_rounds: number;
  correctly_voted_rounds: number;
};

type BubbleData = {
  id: string;
  name: string;
  domain: string;
  score: number;
  color: string;
  totalRounds: number;
  correctRounds: number;
  isCredible: boolean;
};

type SourceBubble = BubbleData & {
  sectorId: string;
  sectorLabel: string;
};

type SectorDef = {
  id: string;
  label: string;
  bubbles: BubbleData[];
};

type PackedCircle = BubbleData & { cx: number; cy: number; r: number };

type MetricCardProps = {
  icon: typeof Globe;
  label: string;
  value: string;
  detail: string;
};

const SECTOR_BG: Record<string, string> = {
  high: "#F0FAFA",
  mid: "#FFFBF0",
  low: "#FEF9F5",
  unrated: "#F5F5F4",
};

function credColor(score: number): string {
  if (score >= 70) return "#0D9488";
  if (score >= 40) return "#B8935A";
  return "#C2724A";
}

function buildSectors(sources: BackendSource[]): SectorDef[] {
  const toBubble = (source: BackendSource): BubbleData => {
    const score =
      source.community_credibility_pct != null
        ? Math.round(source.community_credibility_pct)
        : source.total_rounds > 0
          ? Math.round(
              (source.correctly_voted_rounds / source.total_rounds) * 100
            )
          : -1;

    return {
      id: source.source_id,
      name: source.name,
      domain: source.domain,
      score: score >= 0 ? score : 0,
      color: score >= 0 ? credColor(score) : "#A8A29E",
      totalRounds: source.total_rounds,
      correctRounds: source.correctly_voted_rounds,
      isCredible: Boolean(source.is_credible),
    };
  };

  const bubbles = sources.map(toBubble);
  const high = bubbles.filter((bubble) => bubble.totalRounds > 0 && bubble.score >= 70);
  const mid = bubbles.filter(
    (bubble) => bubble.totalRounds > 0 && bubble.score >= 40 && bubble.score < 70
  );
  const low = bubbles.filter((bubble) => bubble.totalRounds > 0 && bubble.score < 40);
  const unrated = bubbles.filter((bubble) => bubble.totalRounds === 0);

  const sectors: SectorDef[] = [];
  if (high.length > 0) sectors.push({ id: "high", label: "High Credibility (70%+)", bubbles: high });
  if (mid.length > 0) sectors.push({ id: "mid", label: "Mid Credibility (40-69%)", bubbles: mid });
  if (low.length > 0) sectors.push({ id: "low", label: "Low Credibility (<40%)", bubbles: low });
  if (unrated.length > 0) sectors.push({ id: "unrated", label: "Not Yet Rated", bubbles: unrated });

  return sectors;
}

function packCircles(
  bubbles: BubbleData[],
  width: number,
  height: number,
  labelHeight: number = 14,
  padding: number = 2
): PackedCircle[] {
  const bubbleCount = bubbles.length;
  if (bubbleCount === 0) return [];

  const availableHeight = height - labelHeight;
  const scores = bubbles.map((bubble) => Math.max(bubble.score, 10));
  const totalArea = width * availableHeight * 0.82;
  const sumScores = scores.reduce((sum, score) => sum + score, 0);
  const scaleFactor = Math.sqrt(totalArea / (Math.PI * sumScores));

  const baseRadii = scores.map((score) =>
    Math.max(scaleFactor * Math.sqrt(score), padding + 2)
  );
  const maxAllowedRadius = Math.min(width, availableHeight) * 0.52;
  const maxRadiusScale = Math.min(1, maxAllowedRadius / Math.max(...baseRadii));
  const radii = baseRadii.map((radius) => radius * maxRadiusScale);

  const cx = new Float64Array(bubbleCount);
  const cy = new Float64Array(bubbleCount);
  const columns = Math.ceil(Math.sqrt(bubbleCount * (width / availableHeight)));
  const rows = Math.ceil(bubbleCount / columns);

  for (let index = 0; index < bubbleCount; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    cx[index] = (column + 0.5) * (width / columns);
    cy[index] = labelHeight + (row + 0.5) * (availableHeight / rows);
  }

  const iterations = 600;
  const centerX = width / 2;
  const centerY = labelHeight + availableHeight / 2;

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const strength = 1 - iteration / iterations;

    for (let sourceIndex = 0; sourceIndex < bubbleCount; sourceIndex += 1) {
      for (
        let targetIndex = sourceIndex + 1;
        targetIndex < bubbleCount;
        targetIndex += 1
      ) {
        const dx = cx[targetIndex] - cx[sourceIndex];
        const dy = cy[targetIndex] - cy[sourceIndex];
        const distance = Math.sqrt(dx * dx + dy * dy) || 0.001;
        const minDistance = radii[sourceIndex] + radii[targetIndex] + padding;

        if (distance < minDistance) {
          const overlap =
            ((minDistance - distance) / distance) *
            0.5 *
            (0.4 + 0.6 * strength);
          cx[sourceIndex] -= dx * overlap;
          cy[sourceIndex] -= dy * overlap;
          cx[targetIndex] += dx * overlap;
          cy[targetIndex] += dy * overlap;
        }
      }
    }

    const gravityStrength = 0.008;
    for (let index = 0; index < bubbleCount; index += 1) {
      cx[index] += (centerX - cx[index]) * gravityStrength;
      cy[index] += (centerY - cy[index]) * gravityStrength;
    }

    for (let index = 0; index < bubbleCount; index += 1) {
      cx[index] = Math.max(
        radii[index] + padding,
        Math.min(width - radii[index] - padding, cx[index])
      );
      cy[index] = Math.max(
        labelHeight + radii[index] + padding,
        Math.min(height - radii[index] - padding, cy[index])
      );
    }
  }

  return bubbles.map((bubble, index) => ({
    ...bubble,
    cx: cx[index],
    cy: cy[index],
    r: radii[index],
  }));
}

function sectorDims(count: number): { w: number; h: number } {
  if (count >= 12) return { w: 420, h: 320 };
  if (count >= 8) return { w: 380, h: 290 };
  if (count >= 5) return { w: 340, h: 250 };
  if (count >= 3) return { w: 300, h: 220 };
  return { w: 260, h: 190 };
}

function publishedTimestamp(value: string | null): number {
  if (!value) return 0;

  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function formatPublishedDate(value: string | null): string {
  if (!value) return "Date unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-SG", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function credibilitySummary(source: BubbleData): string {
  if (source.totalRounds === 0) return "Unrated";
  if (source.score >= 70) return "Community trusted";
  if (source.score >= 40) return "Mixed confidence";
  return "High skepticism";
}

function credibilityTone(source: BubbleData): {
  label: string;
  icon: typeof ShieldCheck;
  className: string;
} {
  if (source.totalRounds === 0) {
    return {
      label: "Awaiting market history",
      icon: CircleHelp,
      className: "text-[#78716C]",
    };
  }

  if (source.score >= 70) {
    return {
      label: "Community-trusted source",
      icon: ShieldCheck,
      className: "text-[#0D9488]",
    };
  }

  return {
    label: "Needs closer scrutiny",
    icon: ShieldAlert,
    className: source.score >= 40 ? "text-[#B8935A]" : "text-[#C2724A]",
  };
}

function MetricCard({ icon: Icon, label, value, detail }: MetricCardProps) {
  return (
    <Card size="sm" className="border border-[#E7E5E4] bg-white shadow-none ring-0">
      <CardHeader className="gap-2 py-3">
        <CardDescription className="font-medium uppercase tracking-[0.16em] text-[#A8A29E]">
          {label}
        </CardDescription>
        <CardAction>
          <Icon className="text-[#A8A29E]" />
        </CardAction>
        <CardTitle className="text-2xl font-semibold text-[#292524]">
          {value}
        </CardTitle>
      </CardHeader>
      <CardContent className="pb-3 text-sm text-[#78716C]">
        {detail}
      </CardContent>
    </Card>
  );
}

function BubbleSVG({
  sector,
  packed,
  dims,
  selectedId,
  onBubbleClick,
}: {
  sector: SectorDef;
  packed: PackedCircle[];
  dims: { w: number; h: number };
  selectedId: string | null;
  onBubbleClick: (id: string) => void;
}) {
  return (
    <svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${dims.w} ${dims.h}`}
      preserveAspectRatio="xMidYMid meet"
      className="block"
    >
      <text
        x={10}
        y={16}
        fontSize={10}
        fontWeight="700"
        fill="#78716C"
        fontFamily="DM Sans, Inter, sans-serif"
        letterSpacing="0.08em"
        style={{ userSelect: "none", textTransform: "uppercase" }}
      >
        {sector.label.toUpperCase()}
      </text>

      {packed.map((circle) => {
        const isSelected = selectedId === circle.id;
        const nameFontSize =
          circle.r >= 50 ? 13 : circle.r >= 38 ? 11 : circle.r >= 28 ? 9 : circle.r >= 20 ? 8 : 7;
        const scoreFontSize = Math.max(nameFontSize - 1, 6);
        const displayName =
          circle.name.length > 16 ? `${circle.name.slice(0, 15)}.` : circle.name;
        const words = displayName.split(" ");
        const twoLine = words.length > 1 && circle.r >= 26;
        const lineOne = twoLine ? words[0] : displayName;
        const lineTwo = twoLine ? words.slice(1).join(" ") : null;
        const lineGap = nameFontSize * 1.15;
        const nameY = twoLine
          ? circle.cy - scoreFontSize * 0.7 - lineGap * 0.5
          : circle.cy - scoreFontSize * 0.6;
        const scoreY = twoLine
          ? circle.cy + lineGap + scoreFontSize * 0.3
          : circle.cy + nameFontSize * 0.7;

        return (
          <g
            key={circle.id}
            role="button"
            tabIndex={0}
            aria-label={`Open ${circle.name} articles`}
            onClick={() => onBubbleClick(circle.id)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onBubbleClick(circle.id);
              }
            }}
            className="cursor-pointer"
          >
            {isSelected && (
              <circle
                cx={circle.cx}
                cy={circle.cy}
                r={circle.r + 7}
                fill="none"
                stroke={circle.color}
                strokeWidth={3}
                opacity={0.45}
                strokeDasharray="6 4"
              />
            )}
            <circle
              cx={circle.cx}
              cy={circle.cy}
              r={circle.r}
              fill={circle.color}
              stroke={isSelected ? "#FFFFFF" : "rgba(255,255,255,0.18)"}
              strokeWidth={isSelected ? 2.2 : 1}
            />
            <text
              x={circle.cx}
              y={nameY}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={nameFontSize}
              fontWeight="700"
              fill="#FFFFFF"
              fontFamily="DM Sans, Inter, sans-serif"
              style={{ pointerEvents: "none", userSelect: "none" }}
            >
              {lineOne}
            </text>
            {twoLine && lineTwo && (
              <text
                x={circle.cx}
                y={nameY + lineGap}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={nameFontSize}
                fontWeight="700"
                fill="#FFFFFF"
                fontFamily="DM Sans, Inter, sans-serif"
                style={{ pointerEvents: "none", userSelect: "none" }}
              >
                {lineTwo}
              </text>
            )}
            <text
              x={circle.cx}
              y={scoreY}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={scoreFontSize}
              fontWeight="500"
              fill="rgba(255,255,255,0.88)"
              fontFamily="JetBrains Mono, monospace"
              style={{ pointerEvents: "none", userSelect: "none" }}
            >
              {circle.totalRounds > 0 ? `${circle.score}%` : "N/A"}
            </text>
            {circle.r < 20 && (
              <title>
                {`${circle.name} - ${circle.totalRounds > 0 ? `${circle.score}%` : "Not rated"} (${circle.totalRounds} rounds)`}
              </title>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function SourceMapPage() {
  const { data: rawSources, isLoading, error } = useSources();
  const { data: articles = [], isLoading: articlesLoading } = useArticles();
  const [search, setSearch] = useState("");
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const sectorRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const sourceRecords = useMemo(
    () => (rawSources as BackendSource[]) ?? [],
    [rawSources]
  );

  const sectors = useMemo(() => buildSectors(sourceRecords), [sourceRecords]);

  const packedSectors = useMemo(() => {
    const map: Record<string, { packed: PackedCircle[]; dims: { w: number; h: number } }> = {};

    for (const sector of sectors) {
      const dims = sectorDims(sector.bubbles.length);
      map[sector.id] = {
        packed: packCircles(sector.bubbles, dims.w, dims.h, 20, 4),
        dims,
      };
    }

    return map;
  }, [sectors]);

  const allBubbles = useMemo<SourceBubble[]>(
    () =>
      sectors.flatMap((sector) =>
        sector.bubbles.map((bubble) => ({
          ...bubble,
          sectorId: sector.id,
          sectorLabel: sector.label,
        }))
      ),
    [sectors]
  );

  const activeSourceId = selectedSourceId ?? allBubbles[0]?.id ?? null;
  const selectedBubble =
    allBubbles.find((bubble) => bubble.id === activeSourceId) ?? null;
  const selectedSectorId = selectedBubble?.sectorId ?? null;

  const sourceMap = useMemo(
    () => new Map(sourceRecords.map((source) => [source.source_id, source])),
    [sourceRecords]
  );

  const articlesBySource = useMemo(() => {
    const sortedArticles = [...articles].sort(
      (left, right) =>
        publishedTimestamp(right.published_date) -
        publishedTimestamp(left.published_date)
    );

    return sortedArticles.reduce((map, article) => {
      const sourceArticles = map.get(article.source_id) ?? [];
      sourceArticles.push(article);
      map.set(article.source_id, sourceArticles);
      return map;
    }, new Map<string, Article[]>());
  }, [articles]);

  const selectedSource = activeSourceId ? sourceMap.get(activeSourceId) ?? null : null;
  const selectedArticles = activeSourceId
    ? articlesBySource.get(activeSourceId) ?? []
    : [];

  const searchTerm = search.trim().toLowerCase();
  const sectorResults = searchTerm
    ? sectors.filter((sector) => sector.label.toLowerCase().includes(searchTerm))
    : [];
  const bubbleResults = searchTerm
    ? allBubbles
        .filter(
          (bubble) =>
            bubble.name.toLowerCase().includes(searchTerm) ||
            bubble.domain.toLowerCase().includes(searchTerm)
        )
        .slice(0, 8)
    : [];

  const ratedSources = allBubbles.filter((bubble) => bubble.totalRounds > 0);
  const averageCredibility = ratedSources.length
    ? Math.round(
        ratedSources.reduce((sum, bubble) => sum + bubble.score, 0) /
          ratedSources.length
      )
    : null;

  const scrollToSector = useCallback((sectorId: string) => {
    sectorRefs.current[sectorId]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    setSearch("");
  }, []);

  const selectBubble = useCallback(
    (bubbleId: string, sectorId?: string) => {
      setSelectedSourceId(bubbleId);
      if (sectorId) {
        sectorRefs.current[sectorId]?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
      setSearch("");
    },
    []
  );

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAFAF9]">
        <Loader2 className="size-6 animate-spin text-[#A8A29E]" />
      </div>
    );
  }

  if (error || !rawSources) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAFAF9] px-4">
        <Card className="w-full max-w-md border border-[#E7E5E4] bg-white py-0 shadow-none ring-0">
          <CardHeader className="py-5">
            <CardTitle className="text-[#292524]">Failed to load sources</CardTitle>
            <CardDescription>{error?.message ?? "No data returned."}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (sectors.length === 0) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAFAF9] px-4">
        <Card className="w-full max-w-md border border-[#E7E5E4] bg-white py-0 shadow-none ring-0">
          <CardHeader className="py-5">
            <CardTitle className="text-[#292524]">No sources found</CardTitle>
            <CardDescription>
              Sources will appear here once articles and settlement history are available.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const selectedTone = selectedBubble ? credibilityTone(selectedBubble) : null;
  const SelectedToneIcon = selectedTone?.icon ?? CircleHelp;

  return (
    <div className="min-h-dvh bg-[#FAFAF9]">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-4 py-6 md:px-6 xl:gap-8">
        <section className="relative flex flex-col gap-5 rounded-[28px] border border-[#E7E5E4] bg-white px-5 py-5 shadow-[0_18px_50px_rgba(41,37,36,0.05)] lg:px-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="flex max-w-4xl flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">Desktop view</Badge>
                <Badge variant="outline">
                  Click any source bubble to inspect its article feed
                </Badge>
              </div>
              <div className="flex flex-col gap-2">
                <h1 className="text-3xl font-semibold tracking-tight text-[#292524] sm:text-4xl">
                  Source credibility, mapped for scanning and investigation.
                </h1>
                <p className="max-w-3xl text-sm leading-6 text-[#78716C] sm:text-base">
                  The map stays visual on the left, while the selected source opens a
                  dedicated rail on the right with its article inventory. That keeps the
                  desktop experience exploratory instead of forcing a page jump.
                </p>
              </div>
            </div>

            <div className="relative w-full xl:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#A8A29E]" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search sources or credibility tiers..."
                className="h-11 rounded-xl border-[#E7E5E4] bg-[#FCFCFB] pl-10 pr-10 text-sm text-[#292524] shadow-none"
              />
              {search && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setSearch("")}
                  className="absolute right-1 top-1/2 -translate-y-1/2 text-[#A8A29E]"
                >
                  <X />
                </Button>
              )}

              {searchTerm && (
                <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white shadow-[0_20px_45px_rgba(41,37,36,0.08)]">
                  <div className="flex max-h-80 flex-col overflow-y-auto">
                    {sectorResults.length > 0 && (
                      <div className="flex flex-col">
                        <p className="border-b border-[#F1EFED] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A8A29E]">
                          Credibility tiers
                        </p>
                        {sectorResults.map((sector) => (
                          <button
                            key={sector.id}
                            type="button"
                            onClick={() => scrollToSector(sector.id)}
                            className="flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#FAFAF9]"
                          >
                            <div
                              className="size-3 rounded-full"
                              style={{ backgroundColor: SECTOR_BG[sector.id] }}
                            />
                            <div className="flex flex-1 flex-col gap-0.5">
                              <span className="text-sm font-medium text-[#292524]">
                                {sector.label}
                              </span>
                              <span className="text-xs text-[#A8A29E]">
                                {sector.bubbles.length} sources
                              </span>
                            </div>
                            <ChevronRight className="text-[#A8A29E]" />
                          </button>
                        ))}
                      </div>
                    )}

                    {bubbleResults.length > 0 && (
                      <div className="flex flex-col">
                        <p className="border-y border-[#F1EFED] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A8A29E]">
                          Sources
                        </p>
                        {bubbleResults.map((bubble) => (
                          <button
                            key={bubble.id}
                            type="button"
                            onClick={() => selectBubble(bubble.id, bubble.sectorId)}
                            className="flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#FAFAF9]"
                          >
                            <div
                              className="flex size-9 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                              style={{ backgroundColor: bubble.color }}
                            >
                              {bubble.totalRounds > 0 ? bubble.score : "?"}
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <span className="truncate text-sm font-medium text-[#292524]">
                                {bubble.name}
                              </span>
                              <span className="truncate text-xs text-[#A8A29E]">
                                {bubble.domain} · {bubble.sectorLabel}
                              </span>
                            </div>
                            <ChevronRight className="text-[#A8A29E]" />
                          </button>
                        ))}
                      </div>
                    )}

                    {sectorResults.length === 0 && bubbleResults.length === 0 && (
                      <p className="px-4 py-5 text-sm text-[#A8A29E]">
                        No results for &ldquo;{search}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              icon={Globe}
              label="Tracked sources"
              value={String(allBubbles.length)}
              detail="Every source on the map can open into a linked article list."
            />
            <MetricCard
              icon={LayoutGrid}
              label="Credibility tiers"
              value={String(sectors.length)}
              detail="Grouped by market performance so scanning stays fast."
            />
            <MetricCard
              icon={Newspaper}
              label="Mapped articles"
              value={String(articles.length)}
              detail="Articles are surfaced per source instead of hidden behind another route."
            />
            <MetricCard
              icon={selectedTone?.icon ?? ShieldCheck}
              label="Average score"
              value={averageCredibility != null ? `${averageCredibility}%` : "N/A"}
              detail={
                ratedSources.length > 0
                  ? `${ratedSources.length} sources already have settlement history.`
                  : "Settlement history will appear once rounds start closing."
              }
            />
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(360px,420px)]">
          <Card className="border border-[#E7E5E4] bg-white py-0 shadow-none ring-0">
            <CardHeader className="gap-2 border-b border-[#E7E5E4] py-5">
              <CardDescription className="font-medium uppercase tracking-[0.16em] text-[#A8A29E]">
                Map canvas
              </CardDescription>
              <CardAction className="flex items-center">
                <Badge variant="outline">
                  {selectedBubble ? `${selectedBubble.name} selected` : "Select a source"}
                </Badge>
              </CardAction>
              <CardTitle className="text-[#292524]">Credibility clusters</CardTitle>
              <CardDescription>
                Larger bubbles indicate stronger community credibility. Selecting one
                keeps its article feed pinned in the detail rail.
              </CardDescription>
            </CardHeader>

            <CardContent className="py-5">
              <div className="grid gap-4 lg:grid-cols-2">
                {sectors.map((sector) => {
                  const { packed, dims } = packedSectors[sector.id];
                  const isActiveSector = sector.id === selectedSectorId;

                  return (
                    <div
                      key={sector.id}
                      ref={(element) => {
                        sectorRefs.current[sector.id] = element;
                      }}
                    >
                      <Card
                        className={cn(
                          "overflow-hidden border border-[#E7E5E4] py-0 shadow-none ring-0 transition-all",
                          isActiveSector &&
                            "border-[#C2724A]/40 shadow-[0_18px_40px_rgba(194,114,74,0.12)]"
                        )}
                        style={{ backgroundColor: SECTOR_BG[sector.id] ?? "#F5F5F4" }}
                      >
                        <CardHeader className="border-b border-white/70 py-4">
                          <CardDescription className="font-medium uppercase tracking-[0.16em] text-[#A8A29E]">
                            {sector.label}
                          </CardDescription>
                          <CardAction className="flex items-center">
                            <Badge variant="outline">{sector.bubbles.length} sources</Badge>
                          </CardAction>
                          <CardTitle className="text-lg text-[#292524]">
                            {sector.id === "unrated"
                              ? "Awaiting first settlement"
                              : "Tap into the cluster"}
                          </CardTitle>
                          <CardDescription>
                            Click a bubble to reveal the source profile and linked
                            articles without leaving the map.
                          </CardDescription>
                        </CardHeader>

                        <CardContent className="p-0">
                          <div
                            className="w-full"
                            style={{ aspectRatio: `${dims.w} / ${dims.h}` }}
                          >
                            <BubbleSVG
                              sector={sector}
                              packed={packed}
                              dims={dims}
                              selectedId={activeSourceId}
                              onBubbleClick={(bubbleId) => selectBubble(bubbleId)}
                            />
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  );
                })}
              </div>
            </CardContent>

            <CardFooter className="flex flex-col items-start gap-4 border-t border-[#E7E5E4] bg-[#FCFCFB]">
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-2">
                  <div className="size-3.5 rounded-full bg-[#0D9488]" />
                  <span className="text-sm text-[#78716C]">High 70%+</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-3.5 rounded-full bg-[#B8935A]" />
                  <span className="text-sm text-[#78716C]">Mid 40-69%</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-3.5 rounded-full bg-[#C2724A]" />
                  <span className="text-sm text-[#78716C]">Low under 40%</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-3.5 rounded-full bg-[#A8A29E]" />
                  <span className="text-sm text-[#78716C]">Unrated</span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm text-[#78716C]">
                <div className="size-7 rounded-full bg-[#0D9488]" />
                <div className="size-5 rounded-full bg-[#0D9488]/75" />
                <div className="size-3 rounded-full bg-[#0D9488]/45" />
                <span>Larger bubbles indicate stronger credibility signals.</span>
              </div>
            </CardFooter>
          </Card>

          <Card className="border border-[#E7E5E4] bg-white py-0 shadow-none ring-0 xl:sticky xl:top-24">
            <CardHeader className="gap-2 border-b border-[#E7E5E4] py-5">
              <CardDescription className="font-medium uppercase tracking-[0.16em] text-[#A8A29E]">
                Source detail
              </CardDescription>
              <CardAction className="flex items-center">
                <Badge variant="outline">{selectedArticles.length} articles</Badge>
              </CardAction>
              <CardTitle className="text-[#292524]">
                {selectedBubble?.name ?? "Select a source"}
              </CardTitle>
              <CardDescription>
                {selectedSource?.domain ?? "Choose a bubble to inspect its article footprint."}
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-5 py-5">
              {selectedBubble && (
                <>
                  <div
                    className="flex flex-col gap-4 rounded-2xl border border-[#E7E5E4] px-4 py-4"
                    style={{
                      backgroundColor: SECTOR_BG[selectedBubble.sectorId] ?? "#F5F5F4",
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{selectedBubble.sectorLabel}</Badge>
                      <Badge variant="outline">{credibilitySummary(selectedBubble)}</Badge>
                    </div>

                    <div className="flex flex-col gap-1">
                      <h2 className="text-2xl font-semibold tracking-tight text-[#292524]">
                        {selectedBubble.name}
                      </h2>
                      <p className="text-sm text-[#78716C]">{selectedBubble.domain}</p>
                    </div>

                    <div
                      className={cn(
                        "flex items-center gap-2 text-sm font-medium",
                        selectedTone?.className
                      )}
                    >
                      <SelectedToneIcon />
                      <span>{selectedTone?.label}</span>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Card size="sm" className="border border-[#E7E5E4] bg-[#FCFCFB] shadow-none ring-0">
                      <CardHeader className="py-3">
                        <CardDescription>Community score</CardDescription>
                        <CardTitle className="text-xl text-[#292524]">
                          {selectedBubble.totalRounds > 0 ? `${selectedBubble.score}%` : "N/A"}
                        </CardTitle>
                      </CardHeader>
                    </Card>
                    <Card size="sm" className="border border-[#E7E5E4] bg-[#FCFCFB] shadow-none ring-0">
                      <CardHeader className="py-3">
                        <CardDescription>Resolved rounds</CardDescription>
                        <CardTitle className="text-xl text-[#292524]">
                          {selectedBubble.totalRounds}
                        </CardTitle>
                      </CardHeader>
                    </Card>
                    <Card size="sm" className="border border-[#E7E5E4] bg-[#FCFCFB] shadow-none ring-0">
                      <CardHeader className="py-3">
                        <CardDescription>Correct outcomes</CardDescription>
                        <CardTitle className="text-xl text-[#292524]">
                          {selectedBubble.correctRounds}
                        </CardTitle>
                      </CardHeader>
                    </Card>
                    <Card size="sm" className="border border-[#E7E5E4] bg-[#FCFCFB] shadow-none ring-0">
                      <CardHeader className="py-3">
                        <CardDescription>Ground truth</CardDescription>
                        <CardTitle className="text-xl text-[#292524]">
                          {selectedBubble.isCredible ? "Credible" : "Flagged"}
                        </CardTitle>
                      </CardHeader>
                    </Card>
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <h3 className="text-base font-semibold text-[#292524]">
                        Articles surfaced from this source
                      </h3>
                      <p className="text-sm text-[#78716C]">
                        Clicking an article still takes the user to the full reading view.
                      </p>
                    </div>
                    <Badge variant="outline">{selectedArticles.length} linked</Badge>
                  </div>

                  {articlesLoading && articles.length === 0 ? (
                    <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-[#E7E5E4] bg-[#FCFCFB]">
                      <Loader2 className="size-5 animate-spin text-[#A8A29E]" />
                    </div>
                  ) : selectedArticles.length === 0 ? (
                    <div className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#E7E5E4] bg-[#FCFCFB] px-6 text-center">
                      <Newspaper className="text-[#A8A29E]" />
                      <p className="text-sm font-medium text-[#292524]">
                        No articles linked yet
                      </p>
                      <p className="max-w-xs text-sm leading-6 text-[#78716C]">
                        The source is on the credibility map, but there are no article records
                        attached to it in the current dataset.
                      </p>
                    </div>
                  ) : (
                    <ScrollArea className="h-[min(58vh,720px)] pr-3">
                      <div className="flex flex-col gap-3">
                        {selectedArticles.map((article) => (
                          <Link
                            key={article.article_id}
                            href={`/article/${article.article_id}`}
                            className="block"
                          >
                            <Card
                              size="sm"
                              className="border border-[#E7E5E4] bg-[#FCFCFB] shadow-none ring-0 transition-colors hover:bg-white"
                            >
                              <CardHeader className="gap-2 py-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge variant="outline">{article.topic}</Badge>
                                  <Badge variant="outline">
                                    {formatPublishedDate(article.published_date)}
                                  </Badge>
                                </div>
                                <CardTitle className="text-base leading-snug text-[#292524]">
                                  {article.headline}
                                </CardTitle>
                                <CardDescription className="line-clamp-3 leading-6">
                                  {article.article_text}
                                </CardDescription>
                              </CardHeader>
                              <CardFooter className="justify-between border-t border-[#E7E5E4] bg-white/70">
                                <span className="text-sm text-[#78716C]">
                                  Open article detail
                                </span>
                                <ArrowUpRight className="text-[#A8A29E]" />
                              </CardFooter>
                            </Card>
                          </Link>
                        ))}
                      </div>
                    </ScrollArea>
                  )}
                </>
              )}
            </CardContent>

            <CardFooter className="justify-between gap-3 border-t border-[#E7E5E4] bg-[#FCFCFB] text-sm text-[#78716C]">
              <span>Selection stays pinned while you continue exploring the map.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (allBubbles[0]) setSelectedSourceId(allBubbles[0].id);
                }}
              >
                Reset focus
              </Button>
            </CardFooter>
          </Card>
        </section>
      </div>
    </div>
  );
}
