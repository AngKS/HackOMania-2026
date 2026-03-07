"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import { Search, X, ChevronRight } from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// Data: publishers per sector with credibility scores (0–100)
// ─────────────────────────────────────────────────────────────────────────────

type BubbleData = {
  id: string;
  name: string;
  score: number;   // 0–100
  color: string;
};

type SectorDef = {
  id: string;
  label: string;
  bubbles: BubbleData[];
};

// Color by credibility tier
function credColor(score: number): string {
  if (score >= 70) return "#0D9488"; // teal  — high
  if (score >= 40) return "#B8935A"; // amber — mid
  return "#C2724A";                  // coral — low
}

const SECTORS: SectorDef[] = [
  {
    id: "technology",
    label: "Technology & Science",
    bubbles: [
      { id: "reuters", name: "Reuters",  score: 94, color: credColor(94) },
      { id: "ap",      name: "AP News",  score: 91, color: credColor(91) },
      { id: "bbc",     name: "BBC",      score: 88, color: credColor(88) },
      { id: "verge",   name: "Verge",    score: 85, color: credColor(85) },
      { id: "wired",   name: "Wired",    score: 82, color: credColor(82) },
      { id: "sciam",   name: "Sci.Am",   score: 86, color: credColor(86) },
      { id: "ars",     name: "Ars Tech", score: 89, color: credColor(89) },
      { id: "mit",     name: "MIT TR",   score: 87, color: credColor(87) },
      { id: "zdnet",   name: "ZDNet",    score: 79, color: credColor(79) },
      { id: "nat",     name: "Nature",   score: 90, color: credColor(90) },
      { id: "cnet",    name: "CNET",     score: 51, color: credColor(51) },
      { id: "giz",     name: "Gizmodo",  score: 62, color: credColor(62) },
      { id: "tnw",     name: "TNW",      score: 46, color: credColor(46) },
      { id: "npr",     name: "NPR",      score: 43, color: credColor(43) },
      { id: "tc",      name: "TechCr",   score: 38, color: credColor(38) },
      { id: "engd",    name: "Engadget", score: 35, color: credColor(35) },
    ],
  },
  {
    id: "politics",
    label: "Politics & Opinion",
    bubbles: [
      { id: "guard",  name: "Guardian",      score: 77, color: credColor(77) },
      { id: "alj",    name: "Al Jazeera",    score: 71, color: credColor(71) },
      { id: "scmp",   name: "SCMP",          score: 67, color: credColor(67) },
      { id: "cnn",    name: "CNN",           score: 41, color: credColor(41) },
      { id: "st",     name: "Straits Times", score: 29, color: credColor(29) },
      { id: "pol",    name: "Politico",      score: 33, color: credColor(33) },
      { id: "msn",    name: "MSN",           score: 39, color: credColor(39) },
      { id: "fox",    name: "Fox",           score: 22, color: credColor(22) },
      { id: "rt",     name: "RT",            score: 18, color: credColor(18) },
    ],
  },
  {
    id: "finance",
    label: "Business & Finance",
    bubbles: [
      { id: "bloom",  name: "Bloomberg", score: 91, color: credColor(91) },
      { id: "ft",     name: "FT",        score: 88, color: credColor(88) },
      { id: "forbes", name: "Forbes",    score: 82, color: credColor(82) },
      { id: "nik",    name: "Nikkei",    score: 72, color: credColor(72) },
      { id: "cnbc",   name: "CNBC",      score: 44, color: credColor(44) },
      { id: "inc",    name: "Inc.",       score: 46, color: credColor(46) },
      { id: "wsj",    name: "WSJ",       score: 48, color: credColor(48) },
    ],
  },
  {
    id: "health",
    label: "Health & Wellness",
    bubbles: [
      { id: "nih",    name: "NIH",       score: 95, color: credColor(95) },
      { id: "lancet", name: "Lancet",    score: 93, color: credColor(93) },
      { id: "who",    name: "WHO",       score: 92, color: credColor(92) },
      { id: "nejm",   name: "NEJM",      score: 91, color: credColor(91) },
      { id: "mayo",   name: "Mayo",      score: 90, color: credColor(90) },
      { id: "cdc",    name: "CDC",       score: 88, color: credColor(88) },
      { id: "mnt",    name: "MedNews",   score: 58, color: credColor(58) },
      { id: "webmd",  name: "WebMD",     score: 52, color: credColor(52) },
      { id: "hline",  name: "Hlthline",  score: 31, color: credColor(31) },
      { id: "droz",   name: "Dr. Oz",    score: 27, color: credColor(27) },
    ],
  },
  {
    id: "entertainment",
    label: "Entertainment",
    bubbles: [
      { id: "variety", name: "Variety",  score: 84, color: credColor(84) },
      { id: "ew",      name: "Ent.Wkly", score: 78, color: credColor(78) },
      { id: "ign",     name: "IGN",      score: 76, color: credColor(76) },
      { id: "av",      name: "AV Club",  score: 74, color: credColor(74) },
      { id: "ds",      name: "DeadSpin", score: 79, color: credColor(79) },
      { id: "people",  name: "People",   score: 68, color: credColor(68) },
      { id: "vultr",   name: "Vulture",  score: 63, color: credColor(63) },
      { id: "thr",     name: "THR",      score: 55, color: credColor(55) },
      { id: "pchfk",   name: "Pitchfork",score: 32, color: credColor(32) },
      { id: "eexcl",   name: "E!",       score: 25, color: credColor(25) },
      { id: "tmz",     name: "TMZ",      score: 12, color: credColor(12) },
      { id: "buzz",    name: "BuzzFeed", score: 19, color: credColor(19) },
    ],
  },
  {
    id: "lifestyle",
    label: "Lifestyle",
    bubbles: [
      { id: "harpers", name: "H.Bazaar", score: 83, color: credColor(83) },
      { id: "vogue",   name: "Vogue",    score: 81, color: credColor(81) },
      { id: "elle",    name: "Elle",     score: 77, color: credColor(77) },
      { id: "instyle", name: "InStyle",  score: 85, color: credColor(85) },
      { id: "cosmo",   name: "Cosmo",    score: 69, color: credColor(69) },
      { id: "gq",      name: "GQ",       score: 43, color: credColor(43) },
      { id: "tatler",  name: "Tatler",   score: 42, color: credColor(42) },
      { id: "esquire", name: "Esquire",  score: 49, color: credColor(49) },
    ],
  },
  {
    id: "environment",
    label: "Environment",
    bubbles: [
      { id: "natgeo",  name: "Nat. Geo",  score: 89, color: credColor(89) },
      { id: "esci",    name: "Earth Sci", score: 84, color: credColor(84) },
      { id: "cnnclm",  name: "CNN Clim.", score: 76, color: credColor(76) },
      { id: "grpce",   name: "Greenpeace",score: 47, color: credColor(47) },
      { id: "dmail",   name: "D.Mail",    score: 38, color: credColor(38) },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Circle packing: force-based separation that fills the bounding box
// ─────────────────────────────────────────────────────────────────────────────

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

  // Score → radius weight (area proportional to score)
  // Min score maps to minR, max to maxR
  const scores = bubbles.map((b) => Math.max(b.score, 10));
  const totalArea = W * availH * 0.82; // target fill ~82% of area
  const sumSqScores = scores.reduce((s, sc) => s + sc, 0);
  // radius = k * sqrt(score), k chosen so total area = target
  // sum(pi * (k*sqrt(sc))^2) = totalArea => k^2 * pi * sumScores = totalArea
  const sumScores = scores.reduce((s, sc) => s + sc, 0);
  const k = Math.sqrt(totalArea / (Math.PI * sumScores));

  const radii = scores.map((sc) => Math.max(k * Math.sqrt(sc), padding + 2));

  // Clamp radii so no single bubble exceeds ~55% of min dimension
  const maxAllowed = Math.min(W, availH) * 0.52;
  const scale = Math.min(1, maxAllowed / Math.max(...radii));
  const r = radii.map((ri) => ri * scale);

  // Initial positions: grid-ish seeded layout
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

  // Force simulation: push apart overlapping circles, pull toward center
  const ITERS = 600;
  const cx0 = W / 2;
  const cy0 = labelH + availH / 2;

  for (let iter = 0; iter < ITERS; iter++) {
    const strength = 1 - iter / ITERS; // damping

    // Separation forces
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

    // Gravity toward center (weak)
    const gravStrength = 0.008;
    for (let i = 0; i < n; i++) {
      cx[i] += (cx0 - cx[i]) * gravStrength;
      cy[i] += (cy0 - cy[i]) * gravStrength;
    }

    // Boundary containment
    for (let i = 0; i < n; i++) {
      cx[i] = Math.max(r[i] + padding, Math.min(W - r[i] - padding, cx[i]));
      cy[i] = Math.max(labelH + r[i] + padding, Math.min(H - r[i] - padding, cy[i]));
    }
  }

  return bubbles.map((b, i) => ({
    ...b,
    cx: cx[i],
    cy: cy[i],
    r: r[i],
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// Precompute layouts once (they're deterministic)
// ─────────────────────────────────────────────────────────────────────────────

// Design viewbox dimensions per sector
const SECTOR_DIMS: Record<string, { w: number; h: number }> = {
  technology:    { w: 300, h: 360 },
  politics:      { w: 200, h: 290 },
  finance:       { w: 200, h: 200 },
  health:        { w: 260, h: 280 },
  entertainment: { w: 260, h: 280 },
  lifestyle:     { w: 300, h: 220 },
  environment:   { w: 200, h: 220 },
};

const PACKED: Record<string, PackedCircle[]> = Object.fromEntries(
  SECTORS.map((s) => {
    const { w, h } = SECTOR_DIMS[s.id] ?? { w: 240, h: 240 };
    return [s.id, packCircles(s.bubbles, w, h, 16, 3)];
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// BubbleSVG component
// ─────────────────────────────────────────────────────────────────────────────

function BubbleSVG({
  sector,
  highlightId,
  onBubbleClick,
}: {
  sector: SectorDef;
  highlightId: string | null;
  onBubbleClick: (id: string, name: string) => void;
}) {
  const { w, h } = SECTOR_DIMS[sector.id] ?? { w: 240, h: 240 };
  const circles = PACKED[sector.id];

  return (
    <svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      className="block"
    >
      {/* Sector label */}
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

      {circles.map((c) => {
        const isHighlighted = highlightId === c.id;
        const isDimmed = highlightId !== null && !isHighlighted;

        // Font sizes scaled to bubble radius
        const nameFontSize =
          c.r >= 50 ? 13
          : c.r >= 38 ? 11
          : c.r >= 28 ? 9
          : c.r >= 20 ? 8
          : 7;
        const scoreFontSize = Math.max(nameFontSize - 1, 6);

        // Wrap long names across two lines if radius is large enough
        const words = c.name.split(" ");
        const twoLine = words.length > 1 && c.r >= 26;
        const line1 = twoLine ? words[0] : c.name;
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
            {/* Glow ring on highlight */}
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
            {/* Main bubble */}
            <circle
              cx={c.cx}
              cy={c.cy}
              r={c.r}
              fill={c.color}
              stroke={isHighlighted ? "#fff" : "rgba(255,255,255,0.15)"}
              strokeWidth={isHighlighted ? 2 : 1}
            />
            {/* Name */}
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
            {/* Score */}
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
              {c.score}%
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main page
// ─────────────────────────────────────────────────────────────────────────────

export default function SourceMapPage() {
  const [search, setSearch] = useState("");
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const sectorRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const allBubbles = useMemo(
    () =>
      SECTORS.flatMap((s) =>
        s.bubbles.map((b) => ({ ...b, sectorId: s.id, sectorLabel: s.label }))
      ),
    []
  );

  const searchTerm = search.trim().toLowerCase();

  const sectorResults = searchTerm
    ? SECTORS.filter((s) => s.label.toLowerCase().includes(searchTerm))
    : [];

  const bubbleResults = searchTerm
    ? allBubbles
        .filter(
          (b) =>
            b.name.toLowerCase().includes(searchTerm) ||
            b.sectorLabel.toLowerCase().includes(searchTerm)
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

  const handleBubbleClick = useCallback((id: string, name: string) => {
    setHighlightId((prev) => (prev === id ? null : id));
  }, []);

  const byId = Object.fromEntries(SECTORS.map((s) => [s.id, s]));

  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFAF9]">
      {/* ── Header ── */}
      <header className="sticky top-0 z-30 bg-[#FAFAF9] border-b border-[#E7E5E4] px-4 py-3">
        <div className="flex items-center gap-3 mb-2">
          <div className="flex-1">
            <h1 className="text-base font-bold text-[#292524]">
              Source Credibility Map
            </h1>
            <p className="text-[10px] text-[#A8A29E]">
              Bubble size = credibility score
            </p>
          </div>
          <div className="relative w-[160px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#A8A29E]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search…"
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
                  SECTORS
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
                  PUBLISHERS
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
                      {b.score}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#292524] truncate">
                        {b.name}
                      </p>
                      <p className="text-[10px] text-[#A8A29E]">
                        {b.sectorLabel}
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

      {/* ── Subtitle ── */}
      <p className="px-4 pt-2 pb-1 text-[10px] text-[#78716C]">
        Publishers grouped by sector · Larger bubbles = higher credibility
      </p>

      {/* ── Canvas ── */}
      <div className="flex-1 pb-24 overflow-y-auto">
        <div className="w-full px-2 space-y-2" style={{ maxWidth: 480, margin: "0 auto" }}>

          {/* Row 0: Technology(wide) | Politics(narrow) */}
          <div className="flex gap-1.5">
            <div
              ref={(el) => { sectorRefs.current.technology = el; }}
              className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#F0FAFA]"
              style={{ flex: "300 0 0%", aspectRatio: "300 / 360" }}
            >
              <BubbleSVG sector={byId.technology} highlightId={highlightId} onBubbleClick={handleBubbleClick} />
            </div>
            <div className="flex flex-col gap-1.5" style={{ flex: "200 0 0%" }}>
              <div
                ref={(el) => { sectorRefs.current.politics = el; }}
                className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FEF9F5]"
                style={{ aspectRatio: "200 / 290" }}
              >
                <BubbleSVG sector={byId.politics} highlightId={highlightId} onBubbleClick={handleBubbleClick} />
              </div>
              <div
                ref={(el) => { sectorRefs.current.finance = el; }}
                className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FFFBF0]"
                style={{ aspectRatio: "200 / 200" }}
              >
                <BubbleSVG sector={byId.finance} highlightId={highlightId} onBubbleClick={handleBubbleClick} />
              </div>
            </div>
          </div>

          {/* Row 1: Health | Entertainment */}
          <div className="flex gap-1.5">
            <div
              ref={(el) => { sectorRefs.current.health = el; }}
              className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#F0FAFA]"
              style={{ flex: "260 0 0%", aspectRatio: "260 / 280" }}
            >
              <BubbleSVG sector={byId.health} highlightId={highlightId} onBubbleClick={handleBubbleClick} />
            </div>
            <div
              ref={(el) => { sectorRefs.current.entertainment = el; }}
              className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FEF9F5]"
              style={{ flex: "260 0 0%", aspectRatio: "260 / 280" }}
            >
              <BubbleSVG sector={byId.entertainment} highlightId={highlightId} onBubbleClick={handleBubbleClick} />
            </div>
          </div>

          {/* Row 2: Lifestyle | Environment */}
          <div className="flex gap-1.5">
            <div
              ref={(el) => { sectorRefs.current.lifestyle = el; }}
              className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FFFBF0]"
              style={{ flex: "300 0 0%", aspectRatio: "300 / 220" }}
            >
              <BubbleSVG sector={byId.lifestyle} highlightId={highlightId} onBubbleClick={handleBubbleClick} />
            </div>
            <div
              ref={(el) => { sectorRefs.current.environment = el; }}
              className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#F0FAFA]"
              style={{ flex: "200 0 0%", aspectRatio: "200 / 220" }}
            >
              <BubbleSVG sector={byId.environment} highlightId={highlightId} onBubbleClick={handleBubbleClick} />
            </div>
          </div>

          {/* ── Legend ── */}
          <div className="rounded-xl border border-[#E7E5E4] bg-white px-4 py-3 space-y-2">
            <p className="text-[10px] font-bold text-[#292524]">Legend</p>
            <div className="flex items-center gap-5 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-3.5 rounded-full bg-[#0D9488]" />
                <span className="text-[11px] text-[#78716C]">High ≥70%</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-3.5 rounded-full bg-[#B8935A]" />
                <span className="text-[11px] text-[#78716C]">Mid 40–69%</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-3.5 rounded-full bg-[#C2724A]" />
                <span className="text-[11px] text-[#78716C]">Low &lt;40%</span>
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
