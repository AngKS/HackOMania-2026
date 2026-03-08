# TruthStake Core Flow — Implementation Plan & Reference

> **Commit**: `6c7627b` (final frontend commit before integration, `merged_frontend` branch)
>
> This document maps the core user journey — **Read Article → Source Canvas → Source Details → Betting Page** — with the complete UI/animation code for each step.

---

## Table of Contents

1. [User Flow Overview](#1-user-flow-overview)
2. [Step 1: Article Reading Page](#2-step-1-article-reading-page)
3. [Step 2: Source Credibility Canvas](#3-step-2-source-credibility-canvas)
4. [Step 3: Source Details (Reusable Map)](#4-step-3-source-details-reusable-map)
5. [Step 4: Betting / Staking Page](#5-step-4-betting--staking-page)
6. [Step 5: Results Reveal Flow](#6-step-5-results-reveal-flow)
7. [Animation System](#7-animation-system)
8. [Sound Design System](#8-sound-design-system)
9. [Shared Components Reference](#9-shared-components-reference)
10. [Data Schemas](#10-data-schemas)
11. [File Map](#11-file-map)

---

## 1. User Flow Overview

```
┌─────────────────┐     CTA: "Place         ┌─────────────────┐
│                  │     Your Stake"          │                  │
│   ARTICLE PAGE   │ ──────────────────────►  │   BETTING PAGE   │
│   /article/[id]  │  (after scroll gate)     │   /vote/[id]     │
│                  │                          │                  │
└────────┬─────────┘                          └────────┬─────────┘
         │                                             │
         │  Bottom nav                                 │  After staking
         ▼                                             ▼
┌─────────────────┐                          ┌─────────────────┐
│                  │                          │                  │
│   SOURCE MAP     │                          │   RESULTS REVEAL │
│   /source-map    │                          │   /results/reveal│
│                  │                          │                  │
└────────┬─────────┘                          └─────────────────┘
         │
         │  (also embedded in /results tab)
         ▼
┌─────────────────┐
│ SOURCE DETAILS   │
│ (reusable comp.) │
│ SourceCredMap    │
└─────────────────┘
```

### Flow states

| State | Route | Trigger | Exit |
|-------|-------|---------|------|
| Read article (source hidden) | `/article/[id]` | Tap article card from feed | Scroll to bottom → CTA unlocks |
| Place stake | `/vote/[id]` | "Place Your Stake" CTA | Confirm dialog → success screen |
| Browse sources | `/source-map` | Bottom nav | Tap bubble → highlight + auto-scroll |
| View results | `/results/reveal` | Round settles | 7-step animated reveal → summary |

---

## 2. Step 1: Article Reading Page

**File**: `frontend/src/app/article/[id]/page.tsx` (355 lines)

### Responsibilities

1. Render article headline + paragraphs with source hidden
2. Show countdown timer, community vote bar, and topic badge
3. Gate the "Place Your Stake" CTA behind an IntersectionObserver scroll sentinel
4. Display threaded comments with upvotes and compose box
5. After settlement: reveal back sources and lock staking

### Key Interactions

- **Scroll gate**: An invisible `<div ref={endRef} />` sentinel at the end of the article. When intersected (threshold 0.5), `canVote` flips to `true` and the bottom CTA changes from "Finish reading to unlock voting" to "Place Your Stake".
- **Comment system**: Local state with `useState<Comment[]>`, supports submission (prepend) and upvoting (toggle with `Set<string>`).
- **Router navigation**: CTA pushes to `/vote/${article.article_id}`.

### UI Code

#### Scroll-gated CTA (IntersectionObserver)

```tsx
const [canVote, setCanVote] = useState(false);
const endRef = useRef<HTMLDivElement>(null);

useEffect(() => {
  if (!endRef.current) return;
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) setCanVote(true);
    },
    { threshold: 0.5 }
  );
  observer.observe(endRef.current);
  return () => observer.disconnect();
}, []);
```

#### Source hidden notice (while round is open)

```tsx
{!isSettled && (
  <div className="flex items-center gap-2.5 rounded-xl border border-[#E7E5E4] bg-[#F1F1F1]/50 px-4 py-3 mb-6">
    <ShieldQuestion className="h-4 w-4 text-[#C2724A] shrink-0" />
    <p className="text-xs text-[#78716C]">Source hidden until market closes</p>
  </div>
)}
```

#### Community vote bar

```tsx
<div className="flex rounded overflow-hidden bg-[#F1F1F1] h-7">
  <div
    className="flex items-center justify-center bg-[#C2724A] transition-all"
    style={{ width: `${crediblePct}%` }}
  >
    <span className="font-credit text-[11px] font-semibold text-white">
      {crediblePct}% Credible
    </span>
  </div>
  <div className="flex items-center justify-center flex-1" />
</div>
```

#### Fixed bottom CTA (3 states)

```tsx
<div className="fixed bottom-0 left-0 right-0 z-20 border-t border-[#E7E5E4] bg-[#FAFAF9]/90 backdrop-blur-xl px-5 py-4 safe-bottom">
  <div className="mx-auto max-w-2xl">
    {round.status !== "open" ? (
      /* Closed / Settled: show result, no staking */
      <div className="flex items-center justify-between rounded-xl bg-[#F1F1F1] border border-[#E7E5E4] px-4 h-12">
        <div className="flex items-center gap-2 text-[#78716C]">
          <Lock className="h-4 w-4" />
          <span className="text-sm font-medium">Market closed</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-credit text-sm font-bold text-[#0D9488]">
            {crediblePct}% Credible
          </span>
          <span className="font-credit text-xs text-[#A8A29E]">final</span>
        </div>
      </div>
    ) : canVote ? (
      <button
        onClick={() => router.push(`/vote/${article.article_id}`)}
        className="flex w-full items-center justify-center gap-2 rounded-xl h-12 text-base font-bold text-white bg-[#C2724A] hover:bg-[#A85D3A] transition-all"
      >
        Place Your Stake
      </button>
    ) : (
      <button
        disabled
        className="flex w-full items-center justify-center gap-2 rounded-xl h-12 text-base font-medium text-[#A8A29E] bg-[#F1F1F1] cursor-not-allowed"
      >
        <Lock className="h-4 w-4" />
        Finish reading to unlock voting
      </button>
    )}
  </div>
</div>
```

#### Comment compose box

```tsx
<div className="rounded-xl border border-[#E7E5E4] bg-white overflow-hidden">
  <textarea
    value={commentText}
    onChange={(e) => setCommentText(e.target.value)}
    placeholder="Share your analysis…"
    rows={3}
    className="w-full px-4 pt-3 pb-2 text-sm text-[#292524] placeholder:text-[#A8A29E] bg-transparent resize-none outline-none"
  />
  <div className="flex items-center justify-between px-3 pb-2.5">
    <span className={`font-credit text-[10px] ${commentText.length > 280 ? "text-[#C2724A]" : "text-[#A8A29E]"}`}>
      {commentText.length}/280
    </span>
    <button
      onClick={handleSubmitComment}
      disabled={!commentText.trim() || commentText.length > 280 || isSubmitting}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C2724A] text-white text-[12px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
    >
      <Send className="h-3 w-3" />
      Post
    </button>
  </div>
</div>
```

---

## 3. Step 2: Source Credibility Canvas

**File**: `frontend/src/app/(main)/source-map/page.tsx` (655 lines)

### Responsibilities

1. Full-screen bubble chart showing publishers grouped by 7 sectors
2. Force-based circle packing algorithm (600 iterations, deterministic)
3. Search with instant dropdown (sectors + publishers)
4. Click/tap bubble → highlight ring + auto-dim other bubbles
5. Color-coded by credibility tier: teal ≥70%, amber 40–69%, coral <40%

### Circle Packing Algorithm

```tsx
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
  const scores = bubbles.map((b) => Math.max(b.score, 10));
  const totalArea = W * availH * 0.82; // target fill ~82%
  const sumScores = scores.reduce((s, sc) => s + sc, 0);
  const k = Math.sqrt(totalArea / (Math.PI * sumScores));

  const radii = scores.map((sc) => Math.max(k * Math.sqrt(sc), padding + 2));

  // Clamp so no bubble exceeds ~55% of min dimension
  const maxAllowed = Math.min(W, availH) * 0.52;
  const scale = Math.min(1, maxAllowed / Math.max(...radii));
  const r = radii.map((ri) => ri * scale);

  // Initial positions: grid-ish layout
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

  // Force simulation
  const ITERS = 600;
  const cx0 = W / 2;
  const cy0 = labelH + availH / 2;

  for (let iter = 0; iter < ITERS; iter++) {
    const strength = 1 - iter / ITERS;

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

    // Gravity toward center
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

  return bubbles.map((b, i) => ({ ...b, cx: cx[i], cy: cy[i], r: r[i] }));
}
```

### BubbleSVG Component (per-sector renderer)

```tsx
function BubbleSVG({ sector, highlightId, onBubbleClick }: {
  sector: SectorDef;
  highlightId: string | null;
  onBubbleClick: (id: string, name: string) => void;
}) {
  const { w, h } = SECTOR_DIMS[sector.id] ?? { w: 240, h: 240 };
  const circles = PACKED[sector.id];

  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet" className="block">
      {/* Sector label */}
      <text x={6} y={11} fontSize={9} fontWeight="700" fill="#78716C"
        letterSpacing="0.06em" style={{ textTransform: "uppercase" }}>
        {sector.label.toUpperCase()}
      </text>

      {circles.map((c) => {
        const isHighlighted = highlightId === c.id;
        const isDimmed = highlightId !== null && !isHighlighted;

        return (
          <g key={c.id} onClick={() => onBubbleClick(c.id, c.name)}
            className="cursor-pointer" style={{ opacity: isDimmed ? 0.35 : 1 }}>
            {/* Highlight glow ring */}
            {isHighlighted && (
              <circle cx={c.cx} cy={c.cy} r={c.r + 5} fill="none"
                stroke={c.color} strokeWidth={2.5} opacity={0.6}
                strokeDasharray="5 3" />
            )}
            {/* Main bubble */}
            <circle cx={c.cx} cy={c.cy} r={c.r} fill={c.color}
              stroke={isHighlighted ? "#fff" : "rgba(255,255,255,0.15)"}
              strokeWidth={isHighlighted ? 2 : 1} />
            {/* Name + Score text */}
            <text x={c.cx} y={nameY} textAnchor="middle" fontSize={nameFontSize}
              fontWeight="700" fill="#fff">{c.name}</text>
            <text x={c.cx} y={scoreY} textAnchor="middle" fontSize={scoreFontSize}
              fontWeight="500" fill="rgba(255,255,255,0.88)">{c.score}%</text>
          </g>
        );
      })}
    </svg>
  );
}
```

### Canvas Layout (3-row responsive grid)

```tsx
{/* Row 0: Technology(wide) | Politics + Finance (narrow stacked) */}
<div className="flex gap-1.5">
  <div style={{ flex: "300 0 0%", aspectRatio: "300 / 360" }}
    className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#F0FAFA]">
    <BubbleSVG sector={byId.technology} ... />
  </div>
  <div className="flex flex-col gap-1.5" style={{ flex: "200 0 0%" }}>
    <div style={{ aspectRatio: "200 / 290" }} className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FEF9F5]">
      <BubbleSVG sector={byId.politics} ... />
    </div>
    <div style={{ aspectRatio: "200 / 200" }} className="rounded-xl overflow-hidden border border-[#E7E5E4] bg-[#FFFBF0]">
      <BubbleSVG sector={byId.finance} ... />
    </div>
  </div>
</div>

{/* Row 1: Health | Entertainment */}
<div className="flex gap-1.5">
  <div style={{ flex: "260 0 0%", aspectRatio: "260 / 280" }} className="...bg-[#F0FAFA]">
    <BubbleSVG sector={byId.health} ... />
  </div>
  <div style={{ flex: "260 0 0%", aspectRatio: "260 / 280" }} className="...bg-[#FEF9F5]">
    <BubbleSVG sector={byId.entertainment} ... />
  </div>
</div>

{/* Row 2: Lifestyle | Environment */}
<div className="flex gap-1.5">
  <div style={{ flex: "300 0 0%", aspectRatio: "300 / 220" }} className="...bg-[#FFFBF0]">
    <BubbleSVG sector={byId.lifestyle} ... />
  </div>
  <div style={{ flex: "200 0 0%", aspectRatio: "200 / 220" }} className="...bg-[#F0FAFA]">
    <BubbleSVG sector={byId.environment} ... />
  </div>
</div>
```

### Search + Highlight Interaction

```tsx
const focusBubble = useCallback((bubbleId: string, sectorId: string) => {
  sectorRefs.current[sectorId]?.scrollIntoView({ behavior: "smooth", block: "start" });
  setHighlightId(bubbleId);
  setTimeout(() => setHighlightId(null), 3000); // auto-clear after 3s
  setSearch("");
}, []);
```

---

## 4. Step 3: Source Details (Reusable Map)

**File**: `frontend/src/components/shared/source-credibility-map.tsx` (467 lines)

### Responsibilities

1. Smaller, embeddable version of the source map (used in `/results` tab)
2. 2-column grid of sector panels with SVG bubble packing
3. Search + dropdown for publisher/sector lookup
4. Click bubble → scroll to sector + highlight for 3.5s

### Seeded Random Packing

```tsx
function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function packBubbles(pubs: MapPublisher[], width: number, height: number, seedBase: number): PackedBubble[] {
  const rand = seededRandom(seedBase);
  const toRadius = (c: number) => 12 + (Math.max(1, Math.min(100, c)) / 100) * 32;

  // Sort largest first → center placement
  const sorted = [...pubs].sort((a, b) => b.credibility - a.credibility);
  const placed: PackedBubble[] = [];

  for (const pub of sorted) {
    const r = toRadius(pub.credibility);
    if (placed.length === 0) {
      placed.push({ ...pub, x: cx + (rand() - 0.5) * 6, y: cy + (rand() - 0.5) * 6, r });
      continue;
    }

    let bestX = cx, bestY = cy, bestScore = Infinity;
    for (let i = 0; i < 80; i++) {
      const ref = placed[Math.floor(rand() * placed.length)];
      const angle = rand() * Math.PI * 2;
      const dist = (ref.r + r) * (0.82 + rand() * 0.12);
      const tx = ref.x + Math.cos(angle) * dist;
      const ty = ref.y + Math.sin(angle) * dist;

      // Overlap penalty + center distance scoring
      let overlapPenalty = 0;
      for (const p of placed) {
        const d = Math.sqrt((tx - p.x) ** 2 + (ty - p.y) ** 2);
        if (d < (p.r + r) * 0.72) overlapPenalty += ((p.r + r) * 0.72 - d) * 4;
      }
      const score = overlapPenalty + Math.sqrt((tx - cx) ** 2 + (ty - cy) ** 2) * 0.25;
      if (score < bestScore) { bestScore = score; bestX = tx; bestY = ty; }
    }
    placed.push({ ...pub, x: bestX, y: bestY, r });
  }
  return placed;
}
```

### SectorPanel SVG Renderer

```tsx
function SectorPanel({ sector, publishers, highlightedId, onBubbleClick, seedBase, sectorConfig }: Props) {
  const packed = packBubbles(publishers, 175, 210, seedBase);
  return (
    <div className="rounded-xl border border-[#E7E5E4] overflow-hidden" style={{ background: "#FAFAF9", width: 175 }}>
      <div className="px-2.5 py-1.5 border-b border-[#E7E5E4]" style={{ background: "#F5F5F4" }}>
        <span className="font-credit text-[9px] font-bold tracking-wider text-[#78716C] uppercase">
          {config.label}
        </span>
      </div>
      <svg width={175} height={210} viewBox="0 0 175 210" className="block"
        style={{ background: config.bgColor }}>
        {packed.map((b) => {
          const color = bubbleColor(b.credibility);
          const isDimmed = highlightedId !== null && highlightedId !== b.id;
          return (
            <g key={b.id} style={{ opacity: isDimmed ? 0.22 : 1, transition: "opacity 0.25s" }}>
              {highlightedId === b.id && (
                <circle cx={b.x} cy={b.y} r={b.r + 5} fill="none"
                  stroke={color} strokeWidth={2} strokeDasharray="4 3" className="animate-pulse" />
              )}
              <circle cx={b.x} cy={b.y} r={b.r} fill={color} />
              {b.r >= 20 && <text x={b.x} y={b.y - 5} ...>{b.shortName}</text>}
              {b.r >= 14 && <text x={b.x} y={b.y + 8} ...>{b.credibility}%</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
```

---

## 5. Step 4: Betting / Staking Page

**File**: `frontend/src/app/vote/[id]/page.tsx` (340 lines)

### Responsibilities

1. Show article summary with countdown timer and current odds
2. 5-choice vote selection grid (Credible, Mostly Credible, Misleading, Not Credible, Satire)
3. Stake amount input with +/- buttons and presets (10, 25, 50, 100, ALL IN)
4. Real-time payout calculator
5. Confirmation dialog → success screen
6. Redirect if round is closed/settled

### Vote Selection Grid

```tsx
<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
  {(Object.keys(VOTE_CHOICE_CONFIG) as VoteChoice[]).map((vc) => {
    const config = VOTE_CHOICE_CONFIG[vc];
    const Icon = VOTE_ICONS[vc]; // CheckCircle2, ShieldCheck, AlertTriangle, XCircle, Laugh
    const total = Object.values(round.tallies).reduce((s, v) => s + v, 0);
    const pct = total > 0 ? Math.round((round.tallies[vc] / total) * 100) : 0;
    const isSelected = choice === vc;

    return (
      <button key={vc} onClick={() => setChoice(vc)}
        className={cn(
          "flex flex-col items-center gap-1.5 rounded-xl border-2 p-4 transition-all",
          isSelected
            ? cn(config.borderColor, config.bgColor)
            : "border-border bg-card hover:bg-surface-elevated"
        )}>
        <Icon className={cn("h-6 w-6", isSelected ? config.color : "text-muted-foreground")} />
        <span className="text-xs font-semibold">{config.label}</span>
        <span className={cn("font-credit text-[11px]", isSelected ? config.color : "text-muted-foreground")}>
          {pct}%
        </span>
      </button>
    );
  })}
</div>
```

### Stake Input with Presets

```tsx
<div className="relative">
  <Coins className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
  <Input type="number" min={1} max={user.credits} value={stakeAmount}
    onChange={(e) => setStakeAmount(e.target.value)}
    placeholder="Enter credits" className="pl-9 h-12 font-credit text-lg bg-card" />
</div>

<div className="flex gap-2">
  {PRESETS.map((amt) => (
    <button key={amt} onClick={() => setStakeAmount(String(amt))}
      className={cn(
        "flex-1 rounded-lg border py-2 text-xs font-credit font-medium transition-all",
        stake === amt
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-card text-muted-foreground hover:text-foreground"
      )}>
      {amt}
    </button>
  ))}
  <button onClick={() => setStakeAmount(String(user.credits))}
    className={cn(
      "flex-1 rounded-lg border py-2 text-xs font-semibold transition-all",
      stake === user.credits
        ? "border-primary bg-primary/10 text-primary"
        : "border-border bg-card text-muted-foreground hover:text-foreground"
    )}>
    ALL IN
  </button>
</div>
```

### Payout Calculator Logic

```tsx
const stake = parseInt(stakeAmount) || 0;
const isValid = choice !== null && stake > 0 && stake <= user.credits;

const choicePool = choice ? round.tallies[choice] + stake : 0;
const totalPool = round.total_credits_staked + stake;
const potentialPayout = choicePool > 0 ? Math.round((stake / choicePool) * totalPool) : 0;
```

### Payout Preview Card

```tsx
{isValid && choiceConfig && (
  <div className="rounded-xl border border-border bg-muted/50 p-4 space-y-2">
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">Your verdict</span>
      <span className={cn("font-semibold", choiceConfig.color)}>{choiceConfig.label}</span>
    </div>
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">You stake</span>
      <CreditDisplay amount={stake} />
    </div>
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">Potential payout</span>
      <span className="font-credit text-credible font-semibold">+{potentialPayout}</span>
    </div>
  </div>
)}
```

### Success State

```tsx
if (submitted) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/20">
        <PartyPopper className="h-10 w-10 text-primary" />
      </div>
      <h1 className="font-headline text-2xl font-bold mb-2">Stake Placed!</h1>
      <p className="text-sm text-muted-foreground mb-1">
        You staked <span className="font-credit text-foreground">{stake}</span> credits on
        <span className={cn("font-semibold", choiceConfig?.color)}> {choiceConfig?.label}</span>
      </p>
      <p className="text-xs text-muted-foreground mb-8">
        Potential payout: <span className="font-credit text-credible">+{potentialPayout}</span>
      </p>
      <div className="flex gap-3">
        <Button variant="outline" onClick={() => router.push("/")}>Back to Home</Button>
        <Button onClick={() => router.push("/results")}>View Results</Button>
      </div>
    </div>
  );
}
```

### Alternative: Binary Vote Panel (VotePanel component)

**File**: `frontend/src/components/vote/vote-panel.tsx` (159 lines)

Simpler 2-choice binary panel with inline staking:

```tsx
<div className="flex gap-2.5 pt-1">
  <button onClick={() => { setSelectedVote("credible"); setHasStaked(true); }}
    className="flex-1 flex items-center justify-center gap-2 h-[52px] rounded-xl bg-[#0D9488] text-white font-bold text-[15px] hover:bg-[#0D9488]/90 active:scale-[0.98] transition-all">
    <ShieldCheck className="w-[18px] h-[18px]" />
    Credible
  </button>
  <button onClick={() => { setSelectedVote("not_credible"); setHasStaked(true); }}
    className="flex-1 flex items-center justify-center gap-2 h-[52px] rounded-xl bg-[#292524] text-white font-bold text-[15px] hover:bg-[#292524]/90 active:scale-[0.98] transition-all">
    <ShieldX className="w-[18px] h-[18px]" />
    Not Credible
  </button>
</div>
```

---

## 6. Step 5: Results Reveal Flow

**File**: `frontend/src/app/(main)/results/reveal/page.tsx` (843 lines)

### Multi-step Reveal Architecture

The reveal is a state machine with 4 top-level steps and 8 sub-states:

```
┌──────────┐    tap     ┌──────────────────────────────────────┐    auto     ┌──────────┐    detail   ┌──────────┐
│ Conclude │ ────────►  │ RevealFlow (sub 0→1→2→3→4→5→6→7)    │ ────────►  │ Summary  │ ────────►  │ Details  │
│ Screen   │            │ (auto-advance chain + button at 5)   │            │ Screen   │            │ Screen   │
└──────────┘            └──────────────────────────────────────┘            └──────────┘            └──────────┘
```

#### Sub-state timeline

| Sub | What happens | Sound | Duration |
|-----|-------------|-------|----------|
| 0→1 | Article card slides in from right | `playWhoosh()` | 300ms delay |
| 1→2 | Vote badge pops in (scale 0→1) | `playPop()` | 1800ms |
| 2→3 | Stake badge slides in from right | `playDing()` | 1500ms |
| 3→4 | Community vote bar animates width | `playCoin()` | 1500ms |
| 4→5 | "Show My Result" button appears | `playWhoosh()` | 1200ms |
| 5→6 | User taps button → gacha slot machine | `playDrumroll(3)` | User-triggered |
| 6→7 | Slot resolves → final result slides in | `playDing()` | 4000ms |
| 7 | Credit counter animates up/down | `playVictory()`/`playLoss()` | 5500ms → complete |

### Auto-advance Chain

```tsx
useEffect(() => {
  if (sub === 0) { const t = setTimeout(() => { playWhoosh(); setSub(1); }, 300); return () => clearTimeout(t); }
}, [sub]);
useEffect(() => {
  if (sub === 1) { const t = setTimeout(() => { playPop(); setSub(2); }, 1800); return () => clearTimeout(t); }
}, [sub]);
useEffect(() => {
  if (sub === 2) { const t = setTimeout(() => { playDing(); setSub(3); }, 1500); return () => clearTimeout(t); }
}, [sub]);
useEffect(() => {
  if (sub === 3) { const t = setTimeout(() => { playCoin(); setSub(4); }, 1500); return () => clearTimeout(t); }
}, [sub]);
useEffect(() => {
  if (sub === 4) { const t = setTimeout(() => { playWhoosh(); setSub(5); }, 1200); return () => clearTimeout(t); }
}, [sub]);
```

### Community Vote Bar Animation (RAF-based)

```tsx
useEffect(() => {
  if (sub !== 4) return;
  const startPct = 50;
  const endPct = crediblePct;
  const start = performance.now();
  const delay = 300;
  const duration = 2000;
  let raf: number;
  let lastRounded = 50;

  function tick(now: number) {
    const elapsed = now - start - delay;
    if (elapsed < 0) { raf = requestAnimationFrame(tick); return; }
    const t = Math.min(elapsed / duration, 1);
    // Cubic ease-in-out
    const eased = t < 0.5
      ? 4 * t * t * t
      : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const precise = startPct + (endPct - startPct) * eased;
    // Drive bar width at sub-pixel precision via DOM
    if (communityBarRef.current) {
      communityBarRef.current.style.width = `${100 - precise}%`;
    }
    // Only re-render when the rounded integer changes
    const rounded = Math.round(precise);
    if (rounded !== lastRounded) {
      lastRounded = rounded;
      setDisplayCredPct(rounded);
    }
    if (t < 1) raf = requestAnimationFrame(tick);
    else setDisplayCredPct(endPct);
  }
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}, [sub, crediblePct]);
```

### Slot Machine / Gacha Animation (GSAP)

```tsx
useEffect(() => {
  if (sub !== 6) return;
  playDrumroll(3);

  const itemWidth = 160;
  const totalItems = 40; // 20 alternating pairs
  const resultIsCredible = isCredibleResult;
  const landIdx = resultIsCredible ? (totalItems - 2) : (totalItems - 1);
  const targetX = -(landIdx * itemWidth + itemWidth / 2);

  if (slotStripRef.current) {
    gsap.fromTo(slotStripRef.current,
      { x: -(itemWidth / 2) },
      {
        x: targetX,
        duration: 3.5,
        ease: "power3.out",
        onUpdate() { if (Math.random() < 0.1) playTick(); },
      }
    );
  }

  const t = setTimeout(() => { playDing(); setSub(7); }, 4000);
  return () => clearTimeout(t);
}, [sub, isCredibleResult]);
```

### Credit Counter Animation (RAF)

```tsx
useEffect(() => {
  if (sub !== 7) return;
  if (isWin) playVictory(); else playLoss();
  const target = Math.abs(netCredits);

  const start = performance.now();
  const delay = 800;
  const duration = 1500;
  let raf: number;

  function tick(now: number) {
    const elapsed = now - start - delay;
    if (elapsed < 0) { raf = requestAnimationFrame(tick); return; }
    const t = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - t, 2); // ease-out quad
    const val = Math.round(eased * target);
    setDisplayCredits(val);
    if (Math.random() < 0.25) playCountTick(val / (target || 1) * 10);
    if (t < 1) { raf = requestAnimationFrame(tick); }
    else { setDisplayCredits(target); playCoin(); }
  }
  raf = requestAnimationFrame(tick);
  const timeout = setTimeout(onComplete, 5500);
  return () => { cancelAnimationFrame(raf); clearTimeout(timeout); };
}, [sub, isWin, netCredits, onComplete]);
```

### Sliding Panel System

Three panels swap using CSS transforms (vote/stake/community → gacha → final result):

```tsx
const panel = sub < 6 ? 0 : sub === 6 ? 1 : 2;

const slideStyle = (targetPanel: number): React.CSSProperties => ({
  transition: "transform 700ms cubic-bezier(0.32,0.72,0,1), opacity 500ms ease-out",
  transform: panel === targetPanel
    ? "translateX(0)"
    : panel > targetPanel ? "translateX(-110%)" : "translateX(110%)",
  opacity: panel === targetPanel ? 1 : 0,
});
```

### CSS Transition Presets

```tsx
const T = "transition-all duration-500 ease-out";
const TFAST = "transition-all duration-300 ease-out";
const TBOUNCE = "transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]";
```

---

## 7. Animation System

### GSAP: Source Diagram Network

**File**: `frontend/src/components/vote/source-diagram.tsx` (203 lines)

Sequential node + connection line reveal using GSAP timeline:

```tsx
useEffect(() => {
  if (!containerRef.current || hasAnimated.current) return;
  hasAnimated.current = true;

  const ctx = gsap.context(() => {
    // Setup: hide everything, prepare stroke dash for line drawing
    const paths = containerRef.current!.querySelectorAll<SVGPathElement>(".conn-path");
    paths.forEach((path) => {
      const len = path.getTotalLength();
      gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
    });
    gsap.set(".src-node", { scale: 0, opacity: 0, transformOrigin: "center" });
    gsap.set(".node-label", { opacity: 0 });
    gsap.set(".vote-node", { scale: 0, opacity: 0, transformOrigin: "center" });

    const tl = gsap.timeline({ defaults: { ease: "back.out(1.7)" } });

    // Main → line draws → Source 2 → line draws → Source 3 → Vote pops
    tl.to(".src-main", { scale: 1, opacity: 1, duration: 0.6 })
      .to(".lbl-main", { opacity: 1, duration: 0.3 }, "-=0.2")
      .to(".conn-1", { strokeDashoffset: 0, duration: 0.5, ease: "power2.inOut" }, "-=0.1")
      .to(".src-2", { scale: 1, opacity: 1, duration: 0.5 }, "-=0.15")
      .to(".lbl-2", { opacity: 1, duration: 0.3 }, "-=0.2")
      .to(".conn-2", { strokeDashoffset: 0, duration: 0.5, ease: "power2.inOut" }, "-=0.1")
      .to(".src-3", { scale: 1, opacity: 1, duration: 0.5 }, "-=0.15")
      .to(".lbl-3", { opacity: 1, duration: 0.3 }, "-=0.2")
      .to(".vote-node", {
        scale: 1, opacity: 1, duration: 0.8,
        ease: "elastic.out(1, 0.5)"  // bouncy entrance for vote node
      }, "-=0.1");
  }, containerRef);

  return () => ctx.revert();
}, []);
```

### Animation Summary Table

| Animation | Tech | Easing | Duration | Location |
|-----------|------|--------|----------|----------|
| Source network nodes | GSAP timeline | `back.out(1.7)` | 0.5–0.6s each | `source-diagram.tsx` |
| Connection line draw | GSAP strokeDashoffset | `power2.inOut` | 0.5s | `source-diagram.tsx` |
| Vote node bounce | GSAP | `elastic.out(1, 0.5)` | 0.8s | `source-diagram.tsx` |
| Slot machine scroll | GSAP fromTo | `power3.out` | 3.5s | `reveal/page.tsx` |
| Community vote bar | RAF custom | cubic ease-in-out | 2s | `reveal/page.tsx` |
| Credit counter | RAF custom | ease-out quad `1-(1-t)²` | 1.5s | `reveal/page.tsx` |
| Panel slides | CSS transform | `cubic-bezier(0.32,0.72,0,1)` | 700ms | `reveal/page.tsx` |
| Badge bounce-in | CSS transition | `cubic-bezier(0.34,1.56,0.64,1)` | 500ms | `reveal/page.tsx` |
| Bubble highlight | CSS opacity | linear | 250ms | `source-credibility-map.tsx` |
| Timer urgent pulse | Tailwind | `animate-pulse` | continuous | `countdown-timer.tsx` |

---

## 8. Sound Design System

**File**: `frontend/src/lib/sounds.ts` (159 lines)

All sounds are synthesized using the Web Audio API (no audio files).

```tsx
let audioCtx: AudioContext | null = null;

function ctx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}
```

| Function | Type | Frequency | Duration | Use case |
|----------|------|-----------|----------|----------|
| `playWhoosh()` | Noise + bandpass | 1000→300Hz | 150ms | Card slide-in transitions |
| `playPop()` | Sine pitch-drop | 600→200Hz | 100ms | Badge pop-in |
| `playDing()` | Sine sustained | 880Hz | 600ms | Stake confirmation, slot resolve |
| `playTick()` | Square wave | 1200Hz | 30ms | Slot machine ticking |
| `playCoin()` | 3-note arpeggio | 1200,1700Hz | 360ms total | Credit award |
| `playVictory()` | 4-note major chord | C-E-G-C (523–1046Hz) | 1.4s | Win result |
| `playLoss()` | 3-note minor desc. | G-F#-B (392–311Hz) | 1.35s | Loss result |
| `playDrumroll(d)` | Triangle random | 180–260Hz | configurable | Slot machine anticipation |
| `playCountTick(p)` | Sine pitch-mod | 600+p*30 Hz | 50ms | Credit counter ticking |

### Sound → Reveal Flow Mapping

```
Sub 0→1: playWhoosh()      (article slides in)
Sub 1→2: playPop()         (vote badge pops)
Sub 2→3: playDing()        (stake badge arrives)
Sub 3→4: playCoin()        (community vote starts)
Sub 4→5: playWhoosh()      (button appears)
Sub 5→6: playWhoosh()      (user taps "Show My Result")
Sub 6:   playDrumroll(3)   (slot machine spins)
         playTick()        (random, 10% chance per GSAP frame)
Sub 6→7: playDing()        (slot resolves)
Sub 7:   playVictory()/playLoss()  (result revealed)
         playCountTick()   (25% chance per RAF frame during credit count)
         playCoin()        (count finishes)
```

---

## 9. Shared Components Reference

### CountdownTimer

**File**: `frontend/src/components/shared/countdown-timer.tsx` (57 lines)

```tsx
export function CountdownTimer({ closesAt, className }: { closesAt: string; className?: string }) {
  // Updates every second, shows HH:MM:SS
  // Pulses red (animate-pulse + text-destructive) when < 10 minutes remain
  // Shows "Closed" when expired
}
```

### CreditDisplay

**File**: `frontend/src/components/shared/credit-display.tsx` (41 lines)

```tsx
export function CreditDisplay({ amount, size = "md", showIcon = true }: CreditDisplayProps) {
  // Inline flex with Coins icon + formatted number
  // Sizes: sm (text-xs), md (text-sm), lg (text-2xl font-bold)
}
```

### OddsBar

**File**: `frontend/src/components/shared/odds-bar.tsx` (103 lines)

```tsx
export function OddsBar({ tallies, showLabels = true, compact = false }: OddsBarProps) {
  // 5-segment horizontal bar showing vote distribution
  // Each segment color-coded per VOTE_CHOICE_CONFIG
  // Labels show percentage + choice name above bar
}
```

### TopicChip

**File**: `frontend/src/components/shared/topic-chip.tsx`

```tsx
// Renders colored badge from TOPIC_COLORS map
// e.g. "Technology" → bg-indigo-500/20 text-indigo-400
```

---

## 10. Data Schemas

**File**: `frontend/src/lib/schemas/index.ts` (225 lines)

All types are Zod schemas with TypeScript inference:

```tsx
// Core domain types
Topic        // 23 values: politics, technology, health, ...
VoteChoice   // 5 values: credible, mostly_credible, misleading, not_credible, satire
RoundStatus  // 3 values: open, closed, settled

// Entity schemas
Article      // { article_id, headline, article_text, source_id, topic, image_url, published_date }
Source       // { source_id, name, domain, logo_url, is_credible }
Round        // { round_id, article_id, opens_at, closes_at, status, result, total_credits_staked, credible_credits, not_credible_credits, tallies }
Vote         // { vote_id, round_id, article_id, user_id, vote_choice, credits_staked, payout_received, is_correct, voted_at }
Comment      // { comment_id, article_id, user_id, username, content, upvotes, created_at }
User         // { user_id, username, email, credits, topics, publishers }
VoteTallies  // { credible, mostly_credible, misleading, not_credible, satire } (all numbers)

// Display config
VOTE_CHOICE_CONFIG  // Maps VoteChoice → { label, color, bgColor, borderColor }
TOPIC_LABELS        // Maps Topic → display name
TOPIC_COLORS        // Maps Topic → Tailwind classes
```

---

## 11. File Map

| File | Lines | Role in Core Flow |
|------|-------|-------------------|
| `app/article/[id]/page.tsx` | 355 | **Step 1**: Article reader, scroll gate, comments, CTA |
| `app/(main)/source-map/page.tsx` | 655 | **Step 2**: Full-screen source credibility bubble chart |
| `components/shared/source-credibility-map.tsx` | 467 | **Step 3**: Reusable sector-grid bubble map (embedded in results) |
| `app/vote/[id]/page.tsx` | 340 | **Step 4**: 5-choice staking interface with payout calc |
| `app/(main)/results/reveal/page.tsx` | 843 | **Step 5**: 8-sub-state animated reveal with GSAP + Web Audio |
| `components/vote/source-diagram.tsx` | 203 | GSAP source network animation |
| `components/vote/vote-panel.tsx` | 159 | Binary vote panel (legacy/simpler variant) |
| `components/shared/countdown-timer.tsx` | 57 | HH:MM:SS countdown with urgent pulse |
| `components/shared/credit-display.tsx` | 41 | Credit amount + coin icon |
| `components/shared/odds-bar.tsx` | 103 | 5-segment vote distribution bar |
| `lib/sounds.ts` | 159 | Web Audio API sound effects (9 functions) |
| `lib/schemas/index.ts` | 225 | Zod schemas + display config |
| `lib/user-context.tsx` | ~142 | Global user state (localStorage-persisted) |
| `lib/data/fake.ts` | — | Mock data provider |

**Total core flow code**: ~3,604 lines across 14 files.
