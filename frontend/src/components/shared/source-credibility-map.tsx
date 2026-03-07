"use client";

import { useState, useRef, useEffect } from "react";
import { Search, X } from "lucide-react";
import { useMapPublishers, useSectorConfig } from "@/lib/queries";
import type { MapSector, MapPublisher } from "@/lib/data/fake";

// ── Bubble packing helpers ────────────────────────────────────────────────────

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type PackedBubble = MapPublisher & { x: number; y: number; r: number };

function packBubbles(
  pubs: MapPublisher[],
  width: number,
  height: number,
  seedBase: number
): PackedBubble[] {
  const rand = seededRandom(seedBase);
  const cx = width / 2;
  const cy = height / 2;

  // Clamp credibility to 1..100 for radius purposes
  const clamp = (v: number) => Math.max(1, Math.min(100, v));

  // Radius: map credibility [1,100] → [12, 44]
  const toRadius = (c: number) => 12 + (clamp(c) / 100) * 32;

  // Sort: largest (most credible) first so they go in center
  const sorted = [...pubs].sort((a, b) => clamp(b.credibility) - clamp(a.credibility));

  const placed: PackedBubble[] = [];

  for (const pub of sorted) {
    const r = toRadius(pub.credibility);

    if (placed.length === 0) {
      placed.push({ ...pub, x: cx + (rand() - 0.5) * 6, y: cy + (rand() - 0.5) * 6, r });
      continue;
    }

    let bestX = cx;
    let bestY = cy;
    let bestScore = Infinity;

    const attempts = 80;
    for (let i = 0; i < attempts; i++) {
      const ref = placed[Math.floor(rand() * placed.length)];
      const angle = rand() * Math.PI * 2;
      const dist = (ref.r + r) * (0.82 + rand() * 0.12);
      const tx = ref.x + Math.cos(angle) * dist;
      const ty = ref.y + Math.sin(angle) * dist;

      // Keep within bounds with padding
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

      if (score < bestScore) {
        bestScore = score;
        bestX = tx;
        bestY = ty;
      }
    }

    placed.push({ ...pub, x: bestX, y: bestY, r });
  }

  return placed;
}

// ── Bubble color based on credibility ───────────────────────────────────────
function bubbleColor(credibility: number): string {
  if (credibility >= 70) return "#0D9488"; // teal – high credibility
  if (credibility >= 40) return "#B8935A"; // amber – mid
  return "#C2724A"; // coral – low credibility
}

// ── Single sector panel ───────────────────────────────────────────────────────

const PANEL_W = 175;
const PANEL_H = 210;

function SectorPanel({
  sector,
  publishers,
  highlightedId,
  onBubbleClick,
  seedBase,
  sectorConfig,
}: {
  sector: MapSector;
  publishers: MapPublisher[];
  highlightedId: string | null;
  onBubbleClick: (pub: MapPublisher) => void;
  seedBase: number;
  sectorConfig: Record<MapSector, { label: string; color: string; bgColor: string }>;
}) {
  const config = sectorConfig[sector];
  const packed = packBubbles(publishers, PANEL_W, PANEL_H, seedBase);

  return (
    <div
      className="rounded-xl border border-[#E7E5E4] overflow-hidden"
      style={{ background: "#FAFAF9", width: PANEL_W }}
    >
      {/* Sector label */}
      <div
        className="px-2.5 py-1.5 border-b border-[#E7E5E4]"
        style={{ background: "#F5F5F4" }}
      >
        <span className="font-credit text-[9px] font-bold tracking-wider text-[#78716C] uppercase">
          {config.label}
        </span>
      </div>

      {/* SVG bubble area */}
      <svg
        width={PANEL_W}
        height={PANEL_H}
        viewBox={`0 0 ${PANEL_W} ${PANEL_H}`}
        className="block"
        style={{ background: config.bgColor, opacity: 1 }}
      >
        {packed.map((b) => {
          const isHighlighted = highlightedId === b.id;
          const isDimmed = highlightedId !== null && !isHighlighted;
          const color = bubbleColor(b.credibility);
          const showName = b.r >= 20;
          const showPct = b.r >= 14;
          const displayPct =
            b.credibility < 0
              ? `${b.credibility}%`
              : `${b.credibility}%`;

          return (
            <g
              key={b.id}
              onClick={() => onBubbleClick(b)}
              className="cursor-pointer"
              style={{ opacity: isDimmed ? 0.22 : 1, transition: "opacity 0.25s" }}
            >
              {/* Highlight ring */}
              {isHighlighted && (
                <circle
                  cx={b.x}
                  cy={b.y}
                  r={b.r + 5}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  className="animate-pulse"
                />
              )}

              {/* Main bubble */}
              <circle
                cx={b.x}
                cy={b.y}
                r={b.r}
                fill={color}
                opacity={isHighlighted ? 1 : 0.92}
              />

              {/* Name */}
              {showName && (
                <text
                  x={b.x}
                  y={b.y - (showPct ? 5 : 0)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={b.r >= 32 ? 8 : 6.5}
                  fontWeight={600}
                  fill="white"
                  className="pointer-events-none select-none"
                >
                  {b.shortName.length > 12
                    ? b.shortName.slice(0, 11) + "."
                    : b.shortName}
                </text>
              )}

              {/* Credibility % */}
              {showPct && (
                <text
                  x={b.x}
                  y={b.y + (showName ? 8 : 0)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={b.r >= 28 ? 11 : b.r >= 20 ? 9 : 8}
                  fontWeight={800}
                  fill="white"
                  className="pointer-events-none select-none"
                >
                  {displayPct}
                </text>
              )}

              {/* Tooltip for tiny bubbles */}
              {!showName && (
                <title>{`${b.name} – ${b.credibility}%`}</title>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function SourceCredibilityMap() {
  const { data: MAP_PUBLISHERS = [] } = useMapPublishers();
  const { data: SECTOR_CONFIG } = useSectorConfig();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [highlightedSector, setHighlightedSector] = useState<MapSector | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const sectorRefs = useRef<Record<string, HTMLDivElement | null>>({});

  if (!SECTOR_CONFIG) return null;

  const sectors = Object.keys(SECTOR_CONFIG) as MapSector[];

  // Search results: publishers + sectors
  const searchResults =
    searchQuery.length > 1
      ? [
          ...MAP_PUBLISHERS.filter(
            (p) =>
              p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
              p.shortName.toLowerCase().includes(searchQuery.toLowerCase())
          ).slice(0, 6),
          ...sectors
            .filter((s) =>
              SECTOR_CONFIG[s].label
                .toLowerCase()
                .includes(searchQuery.toLowerCase())
            )
            .map((s) => ({ type: "sector" as const, sector: s })),
        ]
      : [];

  const handleSelectPublisher = (pub: MapPublisher) => {
    setHighlightedId(pub.id);
    setHighlightedSector(pub.sector);
    setSearchQuery("");
    setSearchOpen(false);
    // Scroll to sector panel
    setTimeout(() => {
      sectorRefs.current[pub.sector]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 50);
    setTimeout(() => {
      setHighlightedId(null);
      setHighlightedSector(null);
    }, 3500);
  };

  const handleSelectSector = (sector: MapSector) => {
    setHighlightedSector(sector);
    setSearchQuery("");
    setSearchOpen(false);
    setTimeout(() => {
      sectorRefs.current[sector]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 50);
    setTimeout(() => setHighlightedSector(null), 3500);
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="space-y-4">
      {/* Title */}
      <div className="flex items-baseline gap-3">
        <h2 className="text-xl font-bold text-[#292524] tracking-tight">
          Source Credibility Map
        </h2>
        <span className="text-[11px] text-[#A8A29E] font-medium">
          Bubble size = credibility
        </span>
      </div>
      <p className="text-[12px] text-[#78716C] -mt-2">
        Publishers grouped by sector · Larger bubbles indicate higher credibility score
      </p>

      {/* Search bar */}
      <div ref={searchRef} className="relative">
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#E7E5E4] shadow-sm">
          <Search className="w-4 h-4 text-[#A8A29E] shrink-0" />
          <input
            type="text"
            placeholder="Search publisher or sector..."
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            className="flex-1 text-[13px] bg-transparent outline-none text-[#292524] placeholder:text-[#A8A29E]"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery("");
                setHighlightedId(null);
                setHighlightedSector(null);
              }}
              className="text-[#A8A29E] hover:text-[#78716C] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Dropdown */}
        {searchOpen && searchResults.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-[#E7E5E4] rounded-xl shadow-lg z-20 overflow-hidden">
            {searchResults.map((item, i) => {
              if ("type" in item && item.type === "sector") {
                const cfg = SECTOR_CONFIG[item.sector];
                return (
                  <button
                    key={`sec-${item.sector}`}
                    onClick={() => handleSelectSector(item.sector)}
                    className="flex items-center gap-3 w-full px-3.5 py-2.5 text-left hover:bg-[#F5F5F4] transition-colors border-t border-[#F5F5F4] first:border-0"
                  >
                    <div
                      className="w-5 h-5 rounded-md shrink-0 flex items-center justify-center"
                      style={{ background: cfg.bgColor }}
                    >
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ background: cfg.color }}
                      />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#292524]">
                        {cfg.label}
                      </p>
                      <p className="text-[10px] text-[#A8A29E]">Sector</p>
                    </div>
                  </button>
                );
              }
              const pub = item as MapPublisher;
              const color = bubbleColor(pub.credibility);
              return (
                <button
                  key={`pub-${pub.id}-${i}`}
                  onClick={() => handleSelectPublisher(pub)}
                  className="flex items-center gap-3 w-full px-3.5 py-2.5 text-left hover:bg-[#F5F5F4] transition-colors border-t border-[#F5F5F4] first:border-0"
                >
                  <div
                    className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center"
                    style={{ background: color }}
                  >
                    <span className="text-[7px] font-bold text-white">
                      {pub.credibility}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#292524] truncate">
                      {pub.name}
                    </p>
                    <p className="text-[10px] text-[#A8A29E]">
                      {SECTOR_CONFIG[pub.sector].label} · {pub.credibility}%
                      credibility
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Sector grid — 2 columns */}
      <div className="grid grid-cols-2 gap-3">
        {sectors.map((sector, si) => {
          const pubs = MAP_PUBLISHERS.filter((p) => p.sector === sector);
          const isSectorHighlighted = highlightedSector === sector;
          return (
            <div
              key={sector}
              ref={(el) => { sectorRefs.current[sector] = el; }}
              className="transition-all duration-300"
              style={{
                outline: isSectorHighlighted
                  ? `2px solid ${SECTOR_CONFIG[sector].color}`
                  : "2px solid transparent",
                borderRadius: 12,
              }}
            >
              <SectorPanel
                sector={sector}
                publishers={pubs}
                highlightedId={highlightedId}
                onBubbleClick={handleSelectPublisher}
                seedBase={(si + 1) * 6271}
                sectorConfig={SECTOR_CONFIG}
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
