"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import { Search, X, ChevronRight, Loader2 } from "lucide-react";
import { useSources } from "@/lib/queries";

// ── Types ────────────────────────────────────────────────────────────────────

type BackendSource = {
  source_id: string;
  name: string;
  domain: string;
  logo_url: string | null;
  is_credible: number; // UInt8: 0 or 1
  community_credibility_pct: number | null;
  total_rounds: number;
  correctly_voted_rounds: number;
};

type BubbleData = {
  id: string;
  name: string;
  domain: string;
  score: number; // 0–100
  color: string;
  totalRounds: number;
  correctRounds: number;
  isCredible: boolean;
};

type SectorDef = {
  id: string;
  label: string;
  bubbles: BubbleData[];
};

// ── Color by credibility tier ────────────────────────────────────────────────

function credColor(score: number): string {
  if (score >= 70) return "#0D9488"; // teal  — high
  if (score >= 40) return "#B8935A"; // amber — mid
  return "#C2724A";                  // coral — low
}

// ── Sector background tints ──────────────────────────────────────────────────

const SECTOR_BG: Record<string, string> = {
  high:     "#F0FAFA",
  mid:      "#FFFBF0",
  low:      "#FEF9F5",
  unrated:  "#F5F5F4",
};

// ── Transform backend sources into sectors ───────────────────────────────────

function buildSectors(sources: BackendSource[]): SectorDef[] {
  const toBubble = (s: BackendSource): BubbleData => {
    const score = s.community_credibility_pct != null
      ? Math.round(s.community_credibility_pct)
      : (s.total_rounds > 0
        ? Math.round((s.correctly_voted_rounds / s.total_rounds) * 100)
        : -1); // -1 = unrated

    return {
      id: s.source_id,
      name: s.name,
      domain: s.domain,
      score: score >= 0 ? score : 0,
      color: score >= 0 ? credColor(score) : "#A8A29E",
      totalRounds: s.total_rounds,
      correctRounds: s.correctly_voted_rounds,
      isCredible: Boolean(s.is_credible),
    };
  };

  const bubbles = sources.map(toBubble);

  // Group into credibility tiers
  const high = bubbles.filter((b) => b.totalRounds > 0 && b.score >= 70);
  const mid = bubbles.filter((b) => b.totalRounds > 0 && b.score >= 40 && b.score < 70);
  const low = bubbles.filter((b) => b.totalRounds > 0 && b.score < 40);
  const unrated = bubbles.filter((b) => b.totalRounds === 0);

  const sectors: SectorDef[] = [];
  if (high.length > 0) sectors.push({ id: "high", label: "High Credibility (70%+)", bubbles: high });
  if (mid.length > 0) sectors.push({ id: "mid", label: "Mid Credibility (40–69%)", bubbles: mid });
  if (low.length > 0) sectors.push({ id: "low", label: "Low Credibility (<40%)", bubbles: low });
  if (unrated.length > 0) sectors.push({ id: "unrated", label: "Not Yet Rated", bubbles: unrated });

  return sectors;
}

// ── Circle packing ───────────────────────────────────────────────────────────

type PackedCircle = BubbleData & { cx: number; cy: number; r: number };

function packCircles(
  bubbles: BubbleData[],
  W: number,
  H: number,
  labelH: number = 14,
  padding: number = 2,
): PackedCircle[] {
  const n = bubbles.length;
  if (n === 0) return [];

  const availH = H - labelH;
  const scores = bubbles.map((b) => Math.max(b.score, 10));
  const totalArea = W * availH * 0.82;
  const sumScores = scores.reduce((s, sc) => s + sc, 0);
  const k = Math.sqrt(totalArea / (Math.PI * sumScores));

  const radii = scores.map((sc) => Math.max(k * Math.sqrt(sc), padding + 2));
  const maxAllowed = Math.min(W, availH) * 0.52;
  const scale = Math.min(1, maxAllowed / Math.max(...radii));
  const r = radii.map((ri) => ri * scale);

  const cx = new Float64Array(n);
  const cy = new Float64Array(n);
  const cols = Math.ceil(Math.sqrt(n * (W / availH)));
  const rows = Math.ceil(n / cols);
  for (let i = 0; i < n; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    cx[i] = (col + 0.5) * (W / cols);
    cy[i] = labelH + (row + 0.5) * (availH / rows);
  }

  const ITERS = 600;
  const cx0 = W / 2;
  const cy0 = labelH + availH / 2;

  for (let iter = 0; iter < ITERS; iter++) {
    const strength = 1 - iter / ITERS;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = cx[j] - cx[i];
        const dy = cy[j] - cy[i];
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.001;
        const minDist = r[i] + r[j] + padding;
        if (dist < minDist) {
          const overlap = (minDist - dist) / dist * 0.5 * (0.4 + 0.6 * strength);
          cx[i] -= dx * overlap;
          cy[i] -= dy * overlap;
          cx[j] += dx * overlap;
          cy[j] += dy * overlap;
        }
      }
    }
    const gravStrength = 0.008;
    for (let i = 0; i < n; i++) {
      cx[i] += (cx0 - cx[i]) * gravStrength;
      cy[i] += (cy0 - cy[i]) * gravStrength;
    }
    for (let i = 0; i < n; i++) {
      cx[i] = Math.max(r[i] + padding, Math.min(W - r[i] - padding, cx[i]));
      cy[i] = Math.max(labelH + r[i] + padding, Math.min(H - r[i] - padding, cy[i]));
    }
  }

  return bubbles.map((b, i) => ({ ...b, cx: cx[i], cy: cy[i], r: r[i] }));
}

// ── Compute sector viewbox dimensions based on bubble count ──────────────────

function sectorDims(count: number): { w: number; h: number } {
  if (count >= 12) return { w: 300, h: 360 };
  if (count >= 8) return { w: 280, h: 300 };
  if (count >= 5) return { w: 260, h: 260 };
  if (count >= 3) return { w: 220, h: 220 };
  return { w: 200, h: 200 };
}

// ── BubbleSVG component ──────────────────────────────────────────────────────

function BubbleSVG({
  sector,
  packed,
  dims,
  highlightId,
  onBubbleClick,
}: {
  sector: SectorDef;
  packed: PackedCircle[];
  dims: { w: number; h: number };
  highlightId: string | null;
  onBubbleClick: (id: string, name: string) => void;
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
        x={6}
        y={11}
        fontSize={9}
        fontWeight="700"
        fill="#78716C"
        fontFamily="DM Sans, Inter, sans-serif"
        letterSpacing="0.06em"
        style={{ userSelect: "none", textTransform: "uppercase" }}
      >
        {sector.label.toUpperCase()}
      </text>

      {packed.map((c) => {
        const isHighlighted = highlightId === c.id;
        const isDimmed = highlightId !== null && !isHighlighted;

        const nameFontSize =
          c.r >= 50 ? 13
          : c.r >= 38 ? 11
          : c.r >= 28 ? 9
          : c.r >= 20 ? 8
          : 7;
        const scoreFontSize = Math.max(nameFontSize - 1, 6);

        // Truncate long names
        const displayName = c.name.length > 14 ? c.name.slice(0, 13) + "." : c.name;
        const words = displayName.split(" ");
        const twoLine = words.length > 1 && c.r >= 26;
        const line1 = twoLine ? words[0] : displayName;
        const line2 = twoLine ? words.slice(1).join(" ") : null;

        const lineGap = nameFontSize * 1.15;
        const nameY = twoLine
          ? c.cy - scoreFontSize * 0.7 - lineGap * 0.5
          : c.cy - scoreFontSize * 0.6;
        const scoreY = twoLine
          ? c.cy + lineGap + scoreFontSize * 0.3
          : c.cy + nameFontSize * 0.7;

        return (
          <g
            key={c.id}
            onClick={() => onBubbleClick(c.id, c.name)}
            className="cursor-pointer"
            style={{ opacity: isDimmed ? 0.35 : 1 }}
          >
            {isHighlighted && (
              <circle
                cx={c.cx}
                cy={c.cy}
                r={c.r + 5}
                fill="none"
                stroke={c.color}
                strokeWidth={2.5}
                opacity={0.6}
                strokeDasharray="5 3"
              />
            )}
            <circle
              cx={c.cx}
              cy={c.cy}
              r={c.r}
              fill={c.color}
              stroke={isHighlighted ? "#fff" : "rgba(255,255,255,0.15)"}
              strokeWidth={isHighlighted ? 2 : 1}
            />
            <text
              x={c.cx}
              y={nameY}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={nameFontSize}
              fontWeight="700"
              fill="#fff"
              fontFamily="DM Sans, Inter, sans-serif"
              style={{ pointerEvents: "none", userSelect: "none" }}
            >
              {line1}
            </text>
            {twoLine && line2 && (
              <text
                x={c.cx}
                y={nameY + lineGap}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={nameFontSize}
                fontWeight="700"
                fill="#fff"
                fontFamily="DM Sans, Inter, sans-serif"
                style={{ pointerEvents: "none", userSelect: "none" }}
              >
                {line2}
              </text>
            )}
            <text
              x={c.cx}
              y={scoreY}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={scoreFontSize}
              fontWeight="500"
              fill="rgba(255,255,255,0.88)"
              fontFamily="JetBrains Mono, monospace"
              style={{ pointerEvents: "none", userSelect: "none" }}
            >
              {c.totalRounds > 0 ? `${c.score}%` : "N/A"}
            </text>
            {/* Tooltip for small bubbles */}
            {c.r < 20 && (
              <title>{`${c.name} — ${c.totalRounds > 0 ? `${c.score}%` : "Not rated"} (${c.totalRounds} rounds)`}</title>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export default function SourceMapPage() {
  const { data: rawSources, isLoading, error } = useSources();
  const [search, setSearch] = useState("");
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const sectorRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const sectors = useMemo(
    () => buildSectors((rawSources as BackendSource[]) ?? []),
    [rawSources],
  );

  const packedSectors = useMemo(() => {
    const map: Record<string, { packed: PackedCircle[]; dims: { w: number; h: number } }> = {};
    for (const s of sectors) {
      const dims = sectorDims(s.bubbles.length);
      map[s.id] = { packed: packCircles(s.bubbles, dims.w, dims.h, 16, 3), dims };
    }
    return map;
  }, [sectors]);

  const allBubbles = useMemo(
    () =>
      sectors.flatMap((s) =>
        s.bubbles.map((b) => ({ ...b, sectorId: s.id, sectorLabel: s.label }))
      ),
    [sectors],
  );

  const searchTerm = search.trim().toLowerCase();

  const sectorResults = searchTerm
    ? sectors.filter((s) => s.label.toLowerCase().includes(searchTerm))
    : [];

  const bubbleResults = searchTerm
    ? allBubbles
        .filter(
          (b) =>
            b.name.toLowerCase().includes(searchTerm) ||
            b.domain.toLowerCase().includes(searchTerm)
        )
        .slice(0, 8)
    : [];

  const scrollToSector = useCallback((sectorId: string) => {
    sectorRefs.current[sectorId]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    setSearch("");
  }, []);

  const focusBubble = useCallback((bubbleId: string, sectorId: string) => {
    sectorRefs.current[sectorId]?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    setHighlightId(bubbleId);
    setTimeout(() => setHighlightId(null), 3000);
    setSearch("");
  }, []);

  const handleBubbleClick = useCallback((id: string, _name: string) => {
    setHighlightId((prev) => (prev === id ? null : id));
  }, []);

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FAFAF9]">
        <Loader2 className="h-6 w-6 animate-spin text-[#A8A29E]" />
      </div>
    );
  }

  if (error || !rawSources) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAFAF9] gap-2">
        <p className="text-sm text-[#78716C]">Failed to load sources</p>
        <p className="text-xs text-[#A8A29E]">{error?.message ?? "No data"}</p>
      </div>
    );
  }

  if (sectors.length === 0) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAFAF9] gap-2">
        <p className="text-sm text-[#78716C]">No sources found</p>
        <p className="text-xs text-[#A8A29E]">Sources will appear here once articles are added</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFAF9]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#FAFAF9] border-b border-[#E7E5E4] px-4 py-3">
        <div className="flex items-center gap-3 mb-2">
          <div className="flex-1">
            <h1 className="text-base font-bold text-[#292524]">
              Source Credibility Map
            </h1>
            <p className="text-[10px] text-[#A8A29E]">
              Bubble size = community credibility score
            </p>
          </div>
          <div className="relative w-[160px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#A8A29E]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full rounded-lg bg-white border border-[#E7E5E4] pl-8 pr-7 py-1.5 text-xs text-[#292524] placeholder:text-[#A8A29E] focus:border-[#C2724A] focus:outline-none"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#A8A29E]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Search dropdown */}
        {searchTerm && (
          <div className="absolute left-3 right-3 top-full mt-1 z-40 rounded-xl border border-[#E7E5E4] bg-white shadow-lg overflow-hidden max-h-64 overflow-y-auto">
            {sectorResults.length > 0 && (
              <>
                <p className="px-3 py-1.5 text-[9px] font-bold tracking-widest text-[#A8A29E] bg-[#F9F8F7]">
                  TIERS
                </p>
                {sectorResults.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => scrollToSector(s.id)}
                    className="flex w-full items-center gap-3 px-3 py-2 hover:bg-[#F9F8F7] text-left"
                  >
                    <span className="text-sm font-semibold text-[#292524]">
                      {s.label}
                    </span>
                    <ChevronRight className="ml-auto h-3.5 w-3.5 text-[#A8A29E]" />
                  </button>
                ))}
              </>
            )}
            {bubbleResults.length > 0 && (
              <>
                <p className="px-3 py-1.5 text-[9px] font-bold tracking-widest text-[#A8A29E] bg-[#F9F8F7]">
                  SOURCES
                </p>
                {bubbleResults.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => focusBubble(b.id, b.sectorId)}
                    className="flex w-full items-center gap-3 px-3 py-2 hover:bg-[#F9F8F7] text-left"
                  >
                    <div
                      className="h-7 w-7 rounded-full shrink-0 flex items-center justify-center text-white text-[9px] font-bold"
                      style={{ backgroundColor: b.color }}
                    >
                      {b.totalRounds > 0 ? b.score : "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#292524] truncate">
                        {b.name}
                      </p>
                      <p className="text-[10px] text-[#A8A29E]">
                        {b.domain} · {b.totalRounds > 0 ? `${b.score}% credibility` : "Not yet rated"}
                      </p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-[#A8A29E] shrink-0" />
                  </button>
                ))}
              </>
            )}
            {sectorResults.length === 0 && bubbleResults.length === 0 && (
              <p className="px-3 py-4 text-sm text-[#A8A29E] text-center">
                No results for &ldquo;{search}&rdquo;
              </p>
            )}
          </div>
        )}
      </header>

      {/* Subtitle */}
      <p className="px-4 pt-2 pb-1 text-[10px] text-[#78716C]">
        Sources grouped by community credibility tier · Larger bubbles = higher score · {allBubbles.length} sources
      </p>

      {/* Canvas */}
      <div className="flex-1 pb-24 overflow-y-auto">
        <div className="w-full px-2 space-y-2" style={{ maxWidth: 480, margin: "0 auto" }}>
          {/* Render sector pairs in rows */}
          {(() => {
            const rows: SectorDef[][] = [];
            for (let i = 0; i < sectors.length; i += 2) {
              rows.push(sectors.slice(i, i + 2));
            }
            return rows.map((row, ri) => (
              <div key={ri} className="flex gap-1.5">
                {row.map((sector) => {
                  const { packed, dims } = packedSectors[sector.id];
                  return (
                    <div
                      key={sector.id}
                      ref={(el) => { sectorRefs.current[sector.id] = el; }}
                      className="rounded-xl overflow-hidden border border-[#E7E5E4]"
                      style={{
                        flex: `${dims.w} 0 0%`,
                        aspectRatio: `${dims.w} / ${dims.h}`,
                        background: SECTOR_BG[sector.id] ?? "#F5F5F4",
                      }}
                    >
                      <BubbleSVG
                        sector={sector}
                        packed={packed}
                        dims={dims}
                        highlightId={highlightId}
                        onBubbleClick={handleBubbleClick}
                      />
                    </div>
                  );
                })}
              </div>
            ));
          })()}

          {/* Legend */}
          <div className="rounded-xl border border-[#E7E5E4] bg-white px-4 py-3 space-y-2">
            <p className="text-[10px] font-bold text-[#292524]">Legend</p>
            <div className="flex items-center gap-5 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-3.5 rounded-full bg-[#0D9488]" />
                <span className="text-[11px] text-[#78716C]">High &ge;70%</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-3.5 rounded-full bg-[#B8935A]" />
                <span className="text-[11px] text-[#78716C]">Mid 40-69%</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-3.5 rounded-full bg-[#C2724A]" />
                <span className="text-[11px] text-[#78716C]">Low &lt;40%</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-3.5 rounded-full bg-[#A8A29E]" />
                <span className="text-[11px] text-[#78716C]">Not rated</span>
              </div>
            </div>
            <div className="flex items-end gap-2 pt-0.5">
              <div className="rounded-full bg-[#0D9488]" style={{ width: 28, height: 28 }} />
              <div className="rounded-full bg-[#0D9488]" style={{ width: 18, height: 18, opacity: 0.7 }} />
              <div className="rounded-full bg-[#0D9488]" style={{ width: 10, height: 10, opacity: 0.45 }} />
              <span className="text-[10px] text-[#78716C] ml-1 self-center">
                Larger = more credible
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
