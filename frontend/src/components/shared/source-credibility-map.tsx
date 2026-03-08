"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { useSources } from "@/lib/queries";

// ── Types ────────────────────────────────────────────────────────────────────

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
  shortName: string;
  domain: string;
  credibility: number; // 0–100, -1 = unrated
  totalRounds: number;
  tier: "high" | "mid" | "low" | "unrated";
};

type PackedBubble = BubbleData & { x: number; y: number; r: number };

// ── Helpers ──────────────────────────────────────────────────────────────────

function deriveScore(s: BackendSource): number {
  if (s.community_credibility_pct != null) return Math.round(s.community_credibility_pct);
  if (s.total_rounds > 0) return Math.round((s.correctly_voted_rounds / s.total_rounds) * 100);
  return -1;
}

function shortName(name: string): string {
  if (name.length <= 10) return name;
  // Try abbreviation: first word
  const words = name.split(" ");
  if (words.length >= 2) {
    const first = words[0].length <= 8 ? words[0] : words[0].slice(0, 7) + ".";
    return first;
  }
  return name.slice(0, 9) + ".";
}

function tier(score: number): BubbleData["tier"] {
  if (score < 0) return "unrated";
  if (score >= 70) return "high";
  if (score >= 40) return "mid";
  return "low";
}

function bubbleColor(credibility: number): string {
  if (credibility < 0) return "#A8A29E";
  if (credibility >= 70) return "#0D9488";
  if (credibility >= 40) return "#B8935A";
  return "#C2724A";
}

function transformSources(sources: BackendSource[]): BubbleData[] {
  return sources.map((s) => {
    const score = deriveScore(s);
    return {
      id: s.source_id,
      name: s.name,
      shortName: shortName(s.name),
      domain: s.domain,
      credibility: score >= 0 ? score : 0,
      totalRounds: s.total_rounds,
      tier: tier(score),
    };
  });
}

// ── Bubble packing ───────────────────────────────────────────────────────────

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function packBubbles(
  pubs: BubbleData[],
  width: number,
  height: number,
  seedBase: number
): PackedBubble[] {
  const rand = seededRandom(seedBase);
  const cx = width / 2;
  const cy = height / 2;
  const clamp = (v: number) => Math.max(1, Math.min(100, v));
  const toRadius = (c: number) => 12 + (clamp(c) / 100) * 32;
  const sorted = [...pubs].sort((a, b) => clamp(b.credibility) - clamp(a.credibility));
  const placed: PackedBubble[] = [];

  for (const pub of sorted) {
    const r = toRadius(pub.credibility);
    if (placed.length === 0) {
      placed.push({ ...pub, x: cx + (rand() - 0.5) * 6, y: cy + (rand() - 0.5) * 6, r });
      continue;
    }
    let bestX = cx, bestY = cy, bestScore = Infinity;
    const attempts = 80;
    for (let i = 0; i < attempts; i++) {
      const ref = placed[Math.floor(rand() * placed.length)];
      const angle = rand() * Math.PI * 2;
      const dist = (ref.r + r) * (0.82 + rand() * 0.12);
      const tx = ref.x + Math.cos(angle) * dist;
      const ty = ref.y + Math.sin(angle) * dist;
      const pad = r + 4;
      if (tx < pad || tx > width - pad || ty < pad || ty > height - pad) continue;
      let overlapPenalty = 0;
      for (const p of placed) {
        const d = Math.sqrt((tx - p.x) ** 2 + (ty - p.y) ** 2);
        const minD = (p.r + r) * 0.72;
        if (d < minD) overlapPenalty += (minD - d) * 4;
      }
      const centerDist = Math.sqrt((tx - cx) ** 2 + (ty - cy) ** 2);
      const score = overlapPenalty + centerDist * 0.25;
      if (score < bestScore) { bestScore = score; bestX = tx; bestY = ty; }
    }
    placed.push({ ...pub, x: bestX, y: bestY, r });
  }
  return placed;
}

// ── Tier panel config ────────────────────────────────────────────────────────

const TIER_CONFIG: Record<BubbleData["tier"], { label: string; color: string; bgColor: string }> = {
  high:    { label: "High Credibility (70%+)",  color: "#0D9488", bgColor: "#CCFBF1" },
  mid:     { label: "Mid Credibility (40-69%)", color: "#B8935A", bgColor: "#FEF3C7" },
  low:     { label: "Low Credibility (<40%)",   color: "#C2724A", bgColor: "#FEF9F5" },
  unrated: { label: "Not Yet Rated",            color: "#A8A29E", bgColor: "#F5F5F4" },
};

// ── Single tier panel ────────────────────────────────────────────────────────

const PANEL_W = 175;
const PANEL_H = 210;

function TierPanel({
  tierKey,
  publishers,
  highlightedId,
  onBubbleClick,
  seedBase,
}: {
  tierKey: BubbleData["tier"];
  publishers: BubbleData[];
  highlightedId: string | null;
  onBubbleClick: (pub: BubbleData) => void;
  seedBase: number;
}) {
  const config = TIER_CONFIG[tierKey];
  const packed = packBubbles(publishers, PANEL_W, PANEL_H, seedBase);

  return (
    <div
      className="rounded-xl border border-[#E7E5E4] overflow-hidden"
      style={{ background: "#FAFAF9", width: PANEL_W }}
    >
      <div
        className="px-2.5 py-1.5 border-b border-[#E7E5E4]"
        style={{ background: "#F5F5F4" }}
      >
        <span className="font-credit text-[9px] font-bold tracking-wider text-[#78716C] uppercase">
          {config.label}
        </span>
      </div>
      <svg
        width={PANEL_W}
        height={PANEL_H}
        viewBox={`0 0 ${PANEL_W} ${PANEL_H}`}
        className="block"
        style={{ background: config.bgColor }}
      >
        {packed.map((b) => {
          const isHighlighted = highlightedId === b.id;
          const isDimmed = highlightedId !== null && !isHighlighted;
          const color = bubbleColor(b.credibility);
          const showName = b.r >= 20;
          const showPct = b.r >= 14;

          return (
            <g
              key={b.id}
              onClick={() => onBubbleClick(b)}
              className="cursor-pointer"
              style={{ opacity: isDimmed ? 0.22 : 1, transition: "opacity 0.25s" }}
            >
              {isHighlighted && (
                <circle
                  cx={b.x} cy={b.y} r={b.r + 5}
                  fill="none" stroke={color} strokeWidth={2}
                  strokeDasharray="4 3" className="animate-pulse"
                />
              )}
              <circle
                cx={b.x} cy={b.y} r={b.r}
                fill={color} opacity={isHighlighted ? 1 : 0.92}
              />
              {showName && (
                <text
                  x={b.x} y={b.y - (showPct ? 5 : 0)}
                  textAnchor="middle" dominantBaseline="central"
                  fontSize={b.r >= 32 ? 8 : 6.5} fontWeight={600} fill="white"
                  className="pointer-events-none select-none"
                >
                  {b.shortName.length > 12 ? b.shortName.slice(0, 11) + "." : b.shortName}
                </text>
              )}
              {showPct && (
                <text
                  x={b.x} y={b.y + (showName ? 8 : 0)}
                  textAnchor="middle" dominantBaseline="central"
                  fontSize={b.r >= 28 ? 11 : b.r >= 20 ? 9 : 8} fontWeight={800} fill="white"
                  className="pointer-events-none select-none"
                >
                  {b.totalRounds > 0 ? `${b.credibility}%` : "N/A"}
                </text>
              )}
              {!showName && (
                <title>{`${b.name} — ${b.totalRounds > 0 ? `${b.credibility}%` : "Not rated"} (${b.totalRounds} rounds)`}</title>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export default function SourceCredibilityMap() {
  const { data: rawSources, isLoading } = useSources();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [highlightedTier, setHighlightedTier] = useState<BubbleData["tier"] | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const tierRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const allBubbles = useMemo(
    () => transformSources((rawSources as BackendSource[]) ?? []),
    [rawSources],
  );

  const tiers = useMemo(() => {
    const order: BubbleData["tier"][] = ["high", "mid", "low", "unrated"];
    return order.filter((t) => allBubbles.some((b) => b.tier === t));
  }, [allBubbles]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-[#A8A29E]" />
      </div>
    );
  }

  if (allBubbles.length === 0) return null;

  const searchResults =
    searchQuery.length > 1
      ? [
          ...allBubbles.filter(
            (p) =>
              p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.shortName.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.domain.toLowerCase().includes(searchQuery.toLowerCase())
          ).slice(0, 6),
          ...tiers
            .filter((t) =>
              TIER_CONFIG[t].label
                .toLowerCase()
                .includes(searchQuery.toLowerCase())
            )
            .map((t) => ({ type: "tier" as const, tier: t })),
        ]
      : [];

  const handleSelectPublisher = (pub: BubbleData) => {
    setHighlightedId(pub.id);
    setHighlightedTier(pub.tier);
    setSearchQuery("");
    setSearchOpen(false);
    setTimeout(() => {
      tierRefs.current[pub.tier]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
    setTimeout(() => { setHighlightedId(null); setHighlightedTier(null); }, 3500);
  };

  const handleSelectTier = (t: BubbleData["tier"]) => {
    setHighlightedTier(t);
    setSearchQuery("");
    setSearchOpen(false);
    setTimeout(() => {
      tierRefs.current[t]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
    setTimeout(() => setHighlightedTier(null), 3500);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-baseline gap-3">
        <h2 className="text-xl font-bold text-[#292524] tracking-tight">
          Source Credibility Map
        </h2>
        <span className="text-[11px] text-[#A8A29E] font-medium">
          {allBubbles.length} sources · Bubble size = credibility
        </span>
      </div>
      <p className="text-[12px] text-[#78716C] -mt-2">
        Sources grouped by community credibility tier · Larger bubbles indicate higher credibility score
      </p>

      {/* Search bar */}
      <div ref={searchRef} className="relative">
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#E7E5E4] shadow-sm">
          <Search className="w-4 h-4 text-[#A8A29E] shrink-0" />
          <input
            type="text"
            placeholder="Search source or tier..."
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => { setSearchQuery(e.target.value); setSearchOpen(true); }}
            className="flex-1 text-[13px] bg-transparent outline-none text-[#292524] placeholder:text-[#A8A29E]"
          />
          {searchQuery && (
            <button
              onClick={() => { setSearchQuery(""); setHighlightedId(null); setHighlightedTier(null); }}
              className="text-[#A8A29E] hover:text-[#78716C] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {searchOpen && searchResults.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-[#E7E5E4] rounded-xl shadow-lg z-20 overflow-hidden">
            {searchResults.map((item, i) => {
              if ("type" in item && item.type === "tier") {
                const cfg = TIER_CONFIG[item.tier];
                return (
                  <button
                    key={`tier-${item.tier}`}
                    onClick={() => handleSelectTier(item.tier)}
                    className="flex items-center gap-3 w-full px-3.5 py-2.5 text-left hover:bg-[#F5F5F4] transition-colors border-t border-[#F5F5F4] first:border-0"
                  >
                    <div className="w-5 h-5 rounded-md shrink-0 flex items-center justify-center" style={{ background: cfg.bgColor }}>
                      <div className="w-2 h-2 rounded-full" style={{ background: cfg.color }} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#292524]">{cfg.label}</p>
                      <p className="text-[10px] text-[#A8A29E]">Tier</p>
                    </div>
                  </button>
                );
              }
              const pub = item as BubbleData;
              const color = bubbleColor(pub.credibility);
              return (
                <button
                  key={`pub-${pub.id}-${i}`}
                  onClick={() => handleSelectPublisher(pub)}
                  className="flex items-center gap-3 w-full px-3.5 py-2.5 text-left hover:bg-[#F5F5F4] transition-colors border-t border-[#F5F5F4] first:border-0"
                >
                  <div className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center" style={{ background: color }}>
                    <span className="text-[7px] font-bold text-white">
                      {pub.totalRounds > 0 ? pub.credibility : "?"}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#292524] truncate">{pub.name}</p>
                    <p className="text-[10px] text-[#A8A29E]">
                      {TIER_CONFIG[pub.tier].label} · {pub.totalRounds > 0 ? `${pub.credibility}% credibility` : "Not rated"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Tier grid — 2 columns */}
      <div className="grid grid-cols-2 gap-3">
        {tiers.map((t, si) => {
          const pubs = allBubbles.filter((p) => p.tier === t);
          const isTierHighlighted = highlightedTier === t;
          return (
            <div
              key={t}
              ref={(el) => { tierRefs.current[t] = el; }}
              className="transition-all duration-300"
              style={{
                outline: isTierHighlighted
                  ? `2px solid ${TIER_CONFIG[t].color}`
                  : "2px solid transparent",
                borderRadius: 12,
              }}
            >
              <TierPanel
                tierKey={t}
                publishers={pubs}
                highlightedId={highlightedId}
                onBubbleClick={handleSelectPublisher}
                seedBase={(si + 1) * 6271}
              />
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="rounded-xl border border-[#E7E5E4] bg-white p-4 space-y-3">
        <p className="font-credit text-[10px] font-bold tracking-wider text-[#A8A29E]">
          LEGEND
        </p>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-5 h-5 rounded-full bg-[#C2724A] shrink-0" />
            <span className="text-xs text-[#78716C]">Low Credibility</span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-5 h-5 rounded-full bg-[#0D9488] shrink-0" />
            <span className="text-xs text-[#78716C]">High Credibility</span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1">
              <div className="w-5 h-5 rounded-full bg-[#0D9488]/80 shrink-0" />
              <div className="w-3.5 h-3.5 rounded-full bg-[#0D9488]/60 shrink-0" />
              <div className="w-2 h-2 rounded-full bg-[#0D9488]/40 shrink-0" />
            </div>
            <span className="text-xs text-[#78716C]">High → Low credibility</span>
          </div>
        </div>
      </div>
    </div>
  );
}
