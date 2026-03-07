"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import gsap from "gsap";
import {
  AreaChart,
  Area,
  XAxis,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts";
import {
  Coins,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  ShieldX,
  TrendingUp,
  ThumbsUp,
  MessageCircle,
  CircleCheck,
  Vote,
  Globe,
  Scale,
  Flame,
  Lock,
  Zap,
  Wallet,
  Sparkles,
  Minus,
  Plus,
} from "lucide-react";
import {
  useArticles,
  useActiveRounds,
  useCurrentUser,
  useCommentsForArticle,
  useSources,
  useArticleBackSources,
  usePlaceVote,
  useUserVote,
} from "@/lib/queries";
import { TOPIC_LABELS } from "@/lib/schemas";
import { useUser } from "@/lib/user-context";

type SourceInfo = {
  sourceId: string;
  name: string;
  label: string;
  domain: string;
  type: string;
  founded: string;
  articleCount: number;
  isCredible: boolean;
  credScore: number;
  credChange: string;
  factChecks: number;
  credChart: { month: string; score: number }[];
  radarValues: number[][];
  comments: { id: string; user: string; content: string; upvotes: number; daysAgo: number }[];
};

const RADAR_CONFIGS = [
  { title: "Editorial Quality", color: "#0D9488", axes: ["Accuracy", "Attribution", "Balance", "Corrections", "Independence", "Methodology"] },
  { title: "Content Integrity", color: "#6366F1", axes: ["Headlines", "Citations", "Expert Quotes", "Primary Sources", "Depth", "Originality"] },
  { title: "Trust Signals", color: "#F59E0B", axes: ["Reader Trust", "Peer Citations", "Awards", "Transparency", "Disclosure", "Track Record"] },
  { title: "Digital Presence", color: "#EC4899", axes: ["Social Reach", "Domain Auth", "Cross-Refs", "Archive", "Frequency", "Accessibility"] },
];

const SOURCE_DATA: SourceInfo[] = [
  {
    sourceId: "s1000000-0000-0000-0000-000000000001",
    name: "The Global Herald",
    label: "Global\nHerald",
    domain: "globalherald.com",
    type: "International News Wire",
    founded: "1998",
    articleCount: 1247,
    isCredible: true,
    credScore: 82,
    credChange: "+12%",
    factChecks: 342,
    credChart: [
      { month: "Oct", score: 65 },
      { month: "Nov", score: 68 },
      { month: "Dec", score: 72 },
      { month: "Jan", score: 71 },
      { month: "Feb", score: 76 },
      { month: "Mar 1", score: 78 },
      { month: "Mar 7", score: 82 },
    ],
    radarValues: [
      [88, 82, 78, 85, 80, 76],
      [85, 80, 78, 82, 75, 70],
      [90, 75, 68, 85, 82, 88],
      [72, 80, 78, 85, 65, 75],
    ],
    comments: [
      { id: "sc1", user: "media_watch", content: "Consistent reporting quality over the past year. Their Fed coverage is always well-sourced.", upvotes: 34, daysAgo: 0 },
      { id: "sc2", user: "fact_checker_pro", content: "Cross-referenced their CPI claims — all figures match official BLS data releases.", upvotes: 28, daysAgo: 0 },
      { id: "sc3", user: "econ_student", content: "Good attribution to named economists. Much better than unnamed sources.", upvotes: 19, daysAgo: 2 },
      { id: "sc4", user: "press_critic", content: "Herald has improved significantly since their editorial overhaul in 2024.", upvotes: 15, daysAgo: 5 },
      { id: "sc5", user: "news_junkie", content: "Reliable but sometimes a bit slow to break stories compared to Reuters.", upvotes: 11, daysAgo: 8 },
      { id: "sc6", user: "portfolio_mgr", content: "I've tracked their market predictions for 2 years. About 78% accuracy on directional calls.", upvotes: 22, daysAgo: 14 },
      { id: "sc7", user: "journalism_prof", content: "Solid editorial standards. They retract and correct promptly when errors are found.", upvotes: 9, daysAgo: 21 },
      { id: "sc8", user: "data_nerd", content: "Their data visualization team is underrated. Charts are always sourced properly.", upvotes: 7, daysAgo: 35 },
    ],
  },
  {
    sourceId: "s3000000-0000-0000-0000-000000000003",
    name: "Reuters Insight",
    label: "Reuters\nInsight",
    domain: "reutersinsight.com",
    type: "Financial Analysis",
    founded: "2019",
    articleCount: 583,
    isCredible: true,
    credScore: 74,
    credChange: "+5%",
    factChecks: 128,
    credChart: [
      { month: "Oct", score: 58 },
      { month: "Nov", score: 62 },
      { month: "Dec", score: 59 },
      { month: "Jan", score: 65 },
      { month: "Feb", score: 70 },
      { month: "Mar 1", score: 72 },
      { month: "Mar 7", score: 74 },
    ],
    radarValues: [
      [72, 68, 70, 65, 60, 74],
      [70, 75, 65, 68, 62, 58],
      [65, 55, 45, 60, 58, 62],
      [68, 62, 55, 48, 72, 70],
    ],
    comments: [
      { id: "sc9", user: "markets_daily", content: "Decent analysis but sometimes overly bullish. Their rate predictions have been hit-or-miss.", upvotes: 21, daysAgo: 0 },
      { id: "sc10", user: "quant_trader", content: "Good primary data sourcing. They actually cite the papers they reference.", upvotes: 17, daysAgo: 1 },
      { id: "sc11", user: "media_ethics", content: "Not actually affiliated with Thomson Reuters despite the name. A bit misleading.", upvotes: 38, daysAgo: 3 },
      { id: "sc12", user: "fin_analyst", content: "Their macro analysis is solid but sector-specific coverage is thin.", upvotes: 12, daysAgo: 6 },
      { id: "sc13", user: "news_skeptic", content: "Relatively new outlet. Track record is still being established. Cautiously credible.", upvotes: 9, daysAgo: 15 },
      { id: "sc14", user: "bond_watcher", content: "Great yield curve analysis in their weekly newsletter.", upvotes: 14, daysAgo: 28 },
    ],
  },
  {
    sourceId: "s2000000-0000-0000-0000-000000000002",
    name: "Daily Buzz Wire",
    label: "Buzz\nWire",
    domain: "dailybuzzwire.com",
    type: "Digital Media / Aggregator",
    founded: "2021",
    articleCount: 3892,
    isCredible: false,
    credScore: 31,
    credChange: "-8%",
    factChecks: 47,
    credChart: [
      { month: "Oct", score: 45 },
      { month: "Nov", score: 42 },
      { month: "Dec", score: 38 },
      { month: "Jan", score: 35 },
      { month: "Feb", score: 33 },
      { month: "Mar 1", score: 29 },
      { month: "Mar 7", score: 31 },
    ],
    radarValues: [
      [25, 18, 22, 12, 15, 20],
      [30, 15, 10, 12, 18, 8],
      [20, 10, 5, 12, 8, 15],
      [85, 45, 30, 25, 92, 80],
    ],
    comments: [
      { id: "sc15", user: "debunk_king", content: "Known for sensationalized headlines that don't match article content. Classic clickbait.", upvotes: 45, daysAgo: 0 },
      { id: "sc16", user: "media_literacy", content: "Multiple fact-checks have flagged their health and science coverage as misleading.", upvotes: 38, daysAgo: 1 },
      { id: "sc17", user: "fact_checker_pro", content: "They republish wire stories but add misleading editorialized headlines.", upvotes: 29, daysAgo: 4 },
      { id: "sc18", user: "press_critic", content: "Volume over quality. Nearly 4000 articles but most are barely rewritten press releases.", upvotes: 22, daysAgo: 7 },
      { id: "sc19", user: "ad_watcher", content: "Heavy ad load and sponsored content that's barely distinguishable from editorial.", upvotes: 18, daysAgo: 12 },
      { id: "sc20", user: "journalism_prof", content: "No editorial board listed, no correction policy, no named editors. Major red flags.", upvotes: 33, daysAgo: 25 },
    ],
  },
];

type Phase = "article" | "sources" | "sourceDetail" | "voting";

/* ── Countdown hook ── */
function useCountdown(target: string) {
  const [text, setText] = useState("");
  useEffect(() => {
    const tick = () => {
      const d = new Date(target).getTime() - Date.now();
      if (d <= 0) { setText("Closed"); return; }
      setText(`${Math.floor(d / 3600000)}h ${Math.floor((d % 3600000) / 60000)}m remaining`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);
  return text;
}

function timeAgo(d: string) {
  const m = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  return m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ago`;
}

/* ═══════════════════════════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════════════════════════ */
export default function VotePage() {
  const { user } = useUser();
  const { data: ARTICLES = [] } = useArticles();
  const { data: activeRounds = [] } = useActiveRounds();
  const { data: CURRENT_USER } = useCurrentUser();
  const { data: allSources = [] } = useSources();
  const placeVoteMutation = usePlaceVote();

  const article = ARTICLES[0];
  const round = activeRounds[0];
  const { data: comments = [] } = useCommentsForArticle(article?.article_id);
  const { data: backSourcesData = [] } = useArticleBackSources(article?.article_id);
  const { data: existingVote } = useUserVote(round?.round_id);
  const paragraphs = article?.article_text.split("\n\n") ?? [];

  const [phase, setPhase] = useState<Phase>("article");
  const [stakeAmount, setStakeAmount] = useState(50);
  const [selectedVote, setSelectedVote] = useState<"credible" | "not_credible" | null>(null);
  const [betLocked, setBetLocked] = useState(false);
  const [voteStep, setVoteStep] = useState(1);
  const [activeSourceIdx, setActiveSourceIdx] = useState(0);
  const [detailTab, setDetailTab] = useState<"article" | "publisher">("publisher");
  const [commentFilter, setCommentFilter] = useState<"today" | "week" | "month">("today");
  const countdown = useCountdown(round?.closes_at ?? "");

  const articleRef = useRef<HTMLDivElement>(null);
  const sourcesRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const votingRef = useRef<HTMLDivElement>(null);
  const titleMeasureRef = useRef<HTMLDivElement>(null);
  const [titleSize, setTitleSize] = useState({ w: 342, h: 160 });

  useEffect(() => {
    const el = titleMeasureRef.current;
    if (el) setTitleSize({ w: el.offsetWidth, h: el.offsetHeight });
  }, []);

  const MINI_W = 280;
  const miniScale = MINI_W / titleSize.w;
  const miniH = titleSize.h * miniScale;

  /* ── Transition: Article → Sources ── */
  const handlePlaceBet = useCallback(() => {
    const aEl = articleRef.current;
    const sEl = sourcesRef.current;
    if (!aEl || !sEl) return;

    aEl.scrollTo({ top: 0, behavior: "smooth" });

    setTimeout(() => {
      // Pre-position sources elements off-screen (transforms don't affect flex layout)
      gsap.set(".s-node", { x: 400, opacity: 0, scale: 0.7 });
      gsap.set(".s-conn", { scaleX: 0, opacity: 0 });
      gsap.set(".s-mini", { opacity: 0 }); // hidden placeholder — keeps flex position
      gsap.set(".s-inst", { opacity: 0, y: -20 });
      gsap.set(".s-hint", { opacity: 0, y: 8 });

      // Measure where the title needs to land (mini card's layout position)
      const titleEl = aEl.querySelector(".a-title") as HTMLElement;
      const miniEl = sEl.querySelector(".s-mini") as HTMLElement;
      if (!titleEl || !miniEl) return;

      const titleRect = titleEl.getBoundingClientRect();
      const miniRect = miniEl.getBoundingClientRect();
      const targetScale = miniRect.width / titleRect.width;
      const targetX = (miniRect.left + miniRect.width / 2) - (titleRect.left + titleRect.width / 2);
      const targetY = (miniRect.top + miniRect.height / 2) - (titleRect.top + titleRect.height / 2);

      const tl = gsap.timeline();

      // 1 — paragraphs slide left and out
      tl.to(".a-para", {
        x: -300, opacity: 0, stagger: 0.04, duration: 0.4, ease: "power3.in",
      })
      .to(".a-cta", { opacity: 0, y: 20, duration: 0.25 }, "-=0.25")

      // 2 — article background fades to transparent, revealing sources behind
      .to(aEl, {
        backgroundColor: "rgba(250,250,249,0)",
        duration: 0.6,
        ease: "power2.inOut",
      }, "-=0.1")

      // 3 — title card flies to the end of the source chain (mini card's spot)
      .to(".a-title", {
        x: targetX,
        y: targetY,
        scale: targetScale,
        duration: 0.9,
        ease: "power3.inOut",
      }, "-=0.55")

      // 4 — source circles slide in from right while title is still moving
      .to(".s-node", {
        x: 0, opacity: 1, scale: 1,
        stagger: 0.09, duration: 0.55, ease: "power2.out",
      }, "-=0.5")

      // 5 — connectors draw from main source outward
      .to(".s-conn", {
        scaleX: 1, opacity: 1,
        stagger: 0.08, duration: 0.35, ease: "power2.out",
      }, "-=0.2")

      // 6 — seamless swap: fade title out, reveal mini card underneath
      .to(".a-title", { opacity: 0, duration: 0.15 })
      .set(".s-mini", { opacity: 1 })

      // 7 — switch layers
      .set(aEl, { pointerEvents: "none" })
      .call(() => setPhase("sources"))
      .set(sEl, { pointerEvents: "auto" })

      // 8 — instruction text and hint fade in
      .to(".s-inst", { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, "-=0.15")
      .to(".s-hint", { opacity: 1, y: 0, duration: 0.35 }, "-=0.15");
    }, 450);
  }, []);

  /* ── Transition: Sources → Source Detail ── */
  const handleSourceClick = useCallback((idx: number) => {
    const sEl = sourcesRef.current;
    const dEl = detailRef.current;
    if (!sEl || !dEl) return;

    setActiveSourceIdx(idx);
    setDetailTab("publisher");
    setCommentFilter("today");
    const tl = gsap.timeline();

    // 1 — vertical connector drops down from the clicked source
    tl.fromTo(`.s-vert-conn-${idx}`,
      { scaleY: 0, opacity: 0 },
      { scaleY: 1, opacity: 1, duration: 0.4, ease: "power2.out" }
    )

    // 2 — source info card spawns below the line
    .fromTo(`.s-article-card-${idx}`,
      { opacity: 0, y: -20, scale: 0.95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: "back.out(1.4)" },
      "-=0.1"
    )

    // 3 — other sources, connectors, mini card, instructions, hints slide away
    .to(`.s-node:not(.s-node-${idx})`, { x: 200, opacity: 0, duration: 0.4, ease: "power2.in" }, "-=0.1")
    .to(".s-conn", { opacity: 0, duration: 0.25 }, "-=0.35")
    .to(".s-mini", { x: 200, opacity: 0, duration: 0.35 }, "-=0.35")
    .to(".s-inst", { opacity: 0, y: -20, duration: 0.3 }, "-=0.4")
    .to(".s-hint", { opacity: 0, y: 20, duration: 0.3 }, "-=0.4")

    // 4 — everything slides up together
    .to(sEl, { y: -80, duration: 0.5, ease: "power2.inOut" }, "-=0.1")

    // 5 — fade canvas out, slide detail in
    .call(() => {
      gsap.set(sEl, { pointerEvents: "none" });
      setPhase("sourceDetail");
      gsap.set(dEl, { opacity: 0, y: 40, pointerEvents: "auto" });
      dEl.scrollTop = 0;
    })
    .to(sEl, { opacity: 0, duration: 0.25 })
    .to(dEl, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, "-=0.15");
  }, []);

  /* ── Transition: Sources → Voting ── */
  const handleTitleClick = useCallback(() => {
    const sEl = sourcesRef.current;
    const vEl = votingRef.current;
    if (!sEl || !vEl) return;

    const tl = gsap.timeline();
    tl.to(sEl, { opacity: 0, scale: 1.08, duration: 0.35, ease: "power2.in" })
      .call(() => {
        gsap.set(sEl, { pointerEvents: "none" });
        setPhase("voting");
        setVoteStep(1);
        setSelectedVote(null);
        setBetLocked(false);
        gsap.set(vEl, { opacity: 0, x: 40, pointerEvents: "auto" });
        vEl.scrollTop = 0;
      })
      .to(vEl, { opacity: 1, x: 0, duration: 0.4, ease: "power2.out" });
  }, []);

  /* ── Transition: Back → Sources ── */
  const handleBack = useCallback(() => {
    const cur = phase === "sourceDetail" ? detailRef.current : votingRef.current;
    const sEl = sourcesRef.current;
    if (!cur || !sEl) return;

    const tl = gsap.timeline();

    // 1 — slide current scene away
    tl.to(cur, { opacity: 0, y: 30, duration: 0.4, ease: "power2.in" })
      .call(() => {
        gsap.set(cur, { pointerEvents: "none" });
        setPhase("sources");
        gsap.set(sEl, { y: 0 });
        // Reset all source nodes and hide all vert-conns/cards
        gsap.set(".s-node", { opacity: 1, x: 0, scale: 1 });
        SOURCE_DATA.forEach((_, i) => {
          gsap.set(`.s-article-card-${i}`, { opacity: 0 });
          gsap.set(`.s-vert-conn-${i}`, { scaleY: 0, opacity: 0 });
        });
      })

    // 2 — restore sources canvas visibility
    .to(sEl, { opacity: 1, duration: 0.3 })

    // 3 — all sources ease back
    .to(".s-node", { scale: 1, x: 0, y: 0, duration: 0.7, ease: "power2.out" }, "-=0.15")

    // 4 — connectors, mini card glide in
    .to(".s-conn", { opacity: 1, scaleX: 1, duration: 0.5, ease: "power2.out" }, "-=0.55")
    .to(".s-mini", { x: 0, opacity: 1, duration: 0.6, ease: "power2.out" }, "-=0.5")

    // 5 — instructions and hint fade in last
    .to(".s-inst", { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, "-=0.4")
    .to(".s-hint", { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, "-=0.4")
    .set(sEl, { pointerEvents: "auto" });
  }, [phase]);

  /* ── Vote step transitions ── */
  const goToStep = useCallback((next: number) => {
    const vEl = votingRef.current;
    if (!vEl) return;
    const content = vEl.querySelector(".vs-content") as HTMLElement;
    if (!content) { setVoteStep(next); return; }
    const dir = next > voteStep ? 1 : -1;
    gsap.to(content, {
      x: -60 * dir, opacity: 0, duration: 0.25, ease: "power2.in",
      onComplete: () => {
        setVoteStep(next);
        gsap.fromTo(content, { x: 60 * dir, opacity: 0 }, { x: 0, opacity: 1, duration: 0.35, ease: "power2.out" });
      },
    });
  }, [voteStep]);

  const handleVoteChoice = useCallback((choice: "credible" | "not_credible") => {
    setSelectedVote(choice);
    goToStep(3);
  }, [goToStep]);

  if (!article || !round) return null;

  const credPct = round.total_credits_staked > 0
    ? Math.round((round.credible_credits / round.total_credits_staked) * 100) : 50;
  const potentialPayout = Math.round(stakeAmount * (round.total_credits_staked / round.credible_credits));
  const stakeTier: "low" | "mid" | "high" = stakeAmount <= 25 ? "low" : stakeAmount <= 100 ? "mid" : "high";

  const activeSource = SOURCE_DATA[activeSourceIdx];
  const filteredComments = activeSource.comments.filter((c) => {
    if (commentFilter === "today") return c.daysAgo < 1;
    if (commentFilter === "week") return c.daysAgo <= 7;
    return c.daysAgo <= 30;
  });

  return (
    <div className="h-screen bg-[#FAFAF9] flex flex-col overflow-hidden">
      {/* ─── Header ─── */}
      <header className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4]">
        <span className="text-2xl font-bold text-[#292524] tracking-tight">TruthStake</span>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F1F1] border border-[#E7E5E4]">
          <Coins className="w-4 h-4 text-[#C2724A]" />
          <span className="font-credit text-sm font-bold text-[#292524]">{user.credits.toLocaleString()}</span>
        </div>
      </header>

      {/* ─── Timer ─── */}
      <div className="shrink-0 flex items-center justify-between px-6 py-2.5">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0D9488]/20">
          <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
          <span className="font-credit text-[11px] font-semibold text-[#0D9488]">Market Open</span>
        </div>
        <span className="font-credit text-xs text-[#A8A29E]">{countdown}</span>
      </div>

      {/* ─── Scene viewport ─── */}
      <div className="relative flex-1 overflow-hidden">

        {/* ═══ SCENE 1 · Article ═══ */}
        <div
          ref={articleRef}
          className="absolute inset-0 overflow-y-auto bg-[#FAFAF9] z-20"
          style={{ pointerEvents: phase === "article" ? "auto" : "none" }}
        >
          <div className="px-6 py-4 space-y-5 pb-28">
            {/* Title card */}
            <div ref={titleMeasureRef} className="a-title max-w-[400px] rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_2px_8px_rgba(41,37,36,0.03)] space-y-3">
              <span className="inline-block px-2.5 py-1 rounded-md bg-[#C2724A]/10 font-credit text-[11px] font-semibold text-[#C2724A]">
                {TOPIC_LABELS[article.topic]}
              </span>
              <h1 className="text-xl font-bold text-[#292524] leading-snug tracking-tight">
                {article.headline}
              </h1>
              <div className="flex items-center gap-1.5 text-[#A8A29E]">
                <Coins className="w-3.5 h-3.5" />
                <span className="font-credit text-xs">{round.total_credits_staked.toLocaleString()} credits staked</span>
              </div>
            </div>

            {paragraphs.map((p, i) => (
              <p
                key={i}
                className={`a-para text-[15px] leading-[1.65] ${
                  p.startsWith('"') || p.startsWith('\u201c')
                    ? "italic text-[#292524]"
                    : "text-[#292524]"
                }`}
              >
                {p}
              </p>
            ))}

            <button
              onClick={handlePlaceBet}
              className="a-cta w-full flex items-center justify-center gap-2.5 h-[52px] rounded-lg bg-[#C2724A] text-white font-semibold text-base active:scale-[0.98] transition-transform"
            >
              Place your Bet <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ═══ SCENE 2 · Sources Canvas ═══ */}
        <div
          ref={sourcesRef}
          className="absolute inset-0 flex flex-col items-center justify-center gap-6 py-8 z-10"
          style={{ pointerEvents: "none" }}
        >
          {/* Top instruction */}
          <div className="s-inst text-center px-8 pt-8">
            <p className="text-base font-bold tracking-[0.15em] text-[#A8A29E]">SELECT A SOURCE TO VIEW</p>
            <p className="text-sm text-[#D6D3D1] mt-2">Tap a source to explore its credibility history</p>
          </div>

          {/* Horizontal source chain */}
          <div className="flex items-center justify-center gap-0 px-4 overflow-visible">
            {SOURCE_DATA.map((src, idx) => (
              <div key={idx} className="contents">
                {idx > 0 && <div className="s-conn w-10 h-[3px] bg-[#D6D3D1] origin-left shrink-0" />}
                <div className={`s-node s-node-${idx} shrink-0 relative`}>
                  <button className="group" onClick={() => handleSourceClick(idx)}>
                    <div
                      className={`rounded-full bg-[#F1F1F1] flex items-center justify-center transition-all duration-200 group-hover:scale-[1.06] ${
                        idx === 0
                          ? "shadow-[0_8px_32px_rgba(194,114,74,0.22)] group-hover:shadow-[0_16px_48px_rgba(194,114,74,0.35)]"
                          : "group-hover:shadow-[0_12px_36px_rgba(0,0,0,0.1)]"
                      }`}
                      style={{
                        width: idx === 0 ? 216 : 195,
                        height: idx === 0 ? 216 : 195,
                        border: idx === 0 ? "4px solid #C2724A" : "3px solid #D6D3D1",
                      }}
                    >
                      <span className={`${idx === 0 ? "text-2xl font-bold text-[#292524]" : "text-xl font-semibold text-[#78716C]"} text-center leading-tight whitespace-pre-line`}>
                        {src.label}
                      </span>
                    </div>
                  </button>
                  {/* Vertical connector + source info card — hidden, animated on click */}
                  <div className="absolute top-full left-1/2 -translate-x-1/2 flex flex-col items-center pt-1">
                    <div className={`s-vert-conn s-vert-conn-${idx} w-[3px] h-10 bg-[#D6D3D1] origin-top`} style={{ opacity: 0, transform: "scaleY(0)" }} />
                    <div className={`s-article-card s-article-card-${idx}`} style={{ opacity: 0, width: idx === 0 ? 216 : 195 }}>
                      <div className="rounded-2xl bg-white border border-[#E7E5E4] p-4 shadow-[0_2px_8px_rgba(41,37,36,0.03)] space-y-2.5">
                        <p className="font-credit text-[9px] font-semibold tracking-wider text-[#A8A29E]">SOURCE INFO</p>
                        <p className="text-sm font-semibold text-[#292524] leading-snug">{src.name}</p>
                        <div className="flex items-center gap-2 font-credit text-[10px] text-[#A8A29E]">
                          <Globe className="w-3 h-3" />
                          <span>{src.domain}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            <div className="s-conn w-10 h-[3px] bg-[#D6D3D1] origin-left shrink-0" />

            {/* Mini article title card — CSS-scaled clone of .a-title for seamless swap */}
            <button className="s-mini shrink-0 cursor-pointer text-left" onClick={handleTitleClick}>
              <div className="overflow-hidden" style={{ width: MINI_W, height: miniH }}>
                <div className="origin-top-left" style={{ transform: `scale(${miniScale})`, width: titleSize.w }}>
                  <div className="rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_2px_8px_rgba(41,37,36,0.03)] space-y-3">
                    <span className="inline-block px-2.5 py-1 rounded-md bg-[#C2724A]/10 font-credit text-[11px] font-semibold text-[#C2724A]">
                      {TOPIC_LABELS[article.topic]}
                    </span>
                    <p className="text-xl font-bold text-[#292524] leading-snug tracking-tight">
                      {article.headline}
                    </p>
                    <div className="flex items-center gap-1.5 text-[#A8A29E]">
                      <Coins className="w-3.5 h-3.5" />
                      <span className="font-credit text-xs">{round.total_credits_staked.toLocaleString()} credits staked</span>
                    </div>
                  </div>
                </div>
              </div>
            </button>
          </div>

          {/* Bottom hint */}
          <div className="s-hint text-center pb-8">
            <p className="text-xs text-[#D6D3D1]">Tap on the article title to vote</p>
          </div>
        </div>

        {/* ═══ SCENE 3 · Source Detail ═══ */}
        <div
          ref={detailRef}
          className="absolute inset-0 overflow-y-auto"
          style={{ opacity: 0, pointerEvents: "none" }}
        >
          <div className="px-6 py-4 space-y-5 pb-28">
            {/* Back arrow */}
            <button onClick={handleBack} className="sd-back flex items-center gap-2 text-sm font-medium text-[#C2724A] mb-2">
              <ArrowLeft className="w-4 h-4" /> Back to sources
            </button>

            {/* Pill tab selector */}
            <div className="flex rounded-full bg-[#F1F1F1] p-0.5">
              {(["article", "publisher"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setDetailTab(t)}
                  className={`flex-1 rounded-full py-2 text-[13px] font-medium transition-all ${
                    detailTab === t
                      ? "bg-white text-[#292524] shadow-sm"
                      : "text-[#A8A29E]"
                  }`}
                >
                  {t === "article" ? "Article" : "Publisher Info"}
                </button>
              ))}
            </div>

            {detailTab === "publisher" ? (<>
            {/* Source info card — stats left (1/5), credibility chart right (4/5) */}
            <div className="sd-article rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_2px_8px_rgba(41,37,36,0.03)]">
              {/* Header row */}
              <div className="flex items-center gap-3.5 mb-4">
                <div
                  className="w-12 h-12 rounded-full bg-[#F1F1F1] flex items-center justify-center shrink-0"
                  style={{ border: `3px solid ${activeSourceIdx === 0 ? "#C2724A" : "#D6D3D1"}` }}
                >
                  <span className="text-sm font-bold text-[#292524]">
                    {activeSource.name.split(" ").map(w => w[0]).join("").slice(0, 2)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-bold text-[#292524] leading-snug">{activeSource.name}</h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Globe className="w-3 h-3 text-[#A8A29E]" />
                    <span className="font-credit text-[11px] text-[#78716C]">{activeSource.domain}</span>
                  </div>
                </div>
                <div className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 shrink-0 ${activeSource.isCredible ? "bg-[#0D9488]/10" : "bg-[#C2724A]/10"}`}>
                  {activeSource.isCredible
                    ? <><ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" /><span className="text-[11px] font-bold text-[#0D9488]">Credible</span></>
                    : <><ShieldX className="w-3.5 h-3.5 text-[#C2724A]" /><span className="text-[11px] font-bold text-[#C2724A]">Low Cred</span></>
                  }
                </div>
              </div>
              {/* Body: stats left 1/5, chart right 4/5 */}
              <div className="flex gap-4 items-stretch">
                {/* Left stats column */}
                <div className="w-1/5 flex flex-col gap-2 shrink-0">
                  <div className="rounded-lg bg-[#F1F1F1] p-2 flex-1">
                    <p className="font-credit text-[8px] font-medium tracking-wider text-[#A8A29E]">TYPE</p>
                    <p className="font-credit text-[10px] font-semibold text-[#292524] mt-0.5 leading-tight">{activeSource.type}</p>
                  </div>
                  <div className="rounded-lg bg-[#F1F1F1] p-2 flex-1">
                    <p className="font-credit text-[8px] font-medium tracking-wider text-[#A8A29E]">FOUNDED</p>
                    <p className="font-credit text-[10px] font-semibold text-[#292524] mt-0.5">{activeSource.founded}</p>
                  </div>
                  <div className="rounded-lg bg-[#F1F1F1] p-2 flex-1">
                    <p className="font-credit text-[8px] font-medium tracking-wider text-[#A8A29E]">ARTICLES</p>
                    <p className="font-credit text-[10px] font-semibold text-[#292524] mt-0.5">{activeSource.articleCount.toLocaleString()}</p>
                  </div>
                  <div className="rounded-lg bg-[#F1F1F1] p-2 flex-1">
                    <p className="font-credit text-[8px] font-medium tracking-wider text-[#A8A29E]">SCORE</p>
                    <p className={`font-credit text-[10px] font-semibold mt-0.5 ${activeSource.isCredible ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
                      {activeSource.credScore}%
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F1F1F1] p-2 flex-1">
                    <p className="font-credit text-[8px] font-medium tracking-wider text-[#A8A29E]">CHECKS</p>
                    <p className="font-credit text-[10px] font-semibold text-[#292524] mt-0.5">{activeSource.factChecks}</p>
                  </div>
                </div>
                {/* Right chart — stretches to match stats height */}
                <div className="flex-1 min-w-0 flex flex-col">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-semibold text-[#292524]">Credibility History</span>
                    <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full font-credit text-[10px] font-bold ${
                      activeSource.credChange.startsWith("+") ? "bg-[#0D9488]/10 text-[#0D9488]" : "bg-[#C2724A]/10 text-[#C2724A]"
                    }`}>
                      <TrendingUp className="w-3 h-3" /> {activeSource.credChange}
                    </span>
                  </div>
                  <div className="flex-1 min-h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={activeSource.credChart}>
                        <defs>
                          <linearGradient id="sdGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={activeSource.isCredible ? "#0D9488" : "#C2724A"} stopOpacity={0.2} />
                            <stop offset="100%" stopColor={activeSource.isCredible ? "#0D9488" : "#C2724A"} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#A8A29E", fontSize: 9 }} />
                        <Area type="monotone" dataKey="score" stroke={activeSource.isCredible ? "#0D9488" : "#C2724A"} strokeWidth={2} fill="url(#sdGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* 2-column grid: Community Discussion + Radar Chart */}
            <div className="grid grid-cols-2 gap-4">
              {/* Left: Community Discussion */}
              <div className="sd-slide rounded-2xl bg-white border border-[#E7E5E4] p-4 shadow-[0_2px_8px_rgba(41,37,36,0.03)] flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-[#292524]">Community</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#F1F1F1] font-credit text-[10px] font-semibold text-[#78716C]">{filteredComments.length}</span>
                </div>
                {/* Pill filters */}
                <div className="flex gap-1.5 mb-3">
                  {(["today", "week", "month"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setCommentFilter(f)}
                      className={`px-2.5 py-1 rounded-full font-credit text-[10px] font-semibold transition-all ${
                        commentFilter === f
                          ? "bg-[#C2724A] text-white"
                          : "bg-[#F1F1F1] text-[#78716C] hover:bg-[#E7E5E4]"
                      }`}
                    >
                      {f === "today" ? "Today" : f === "week" ? "Past Week" : "Past Month"}
                    </button>
                  ))}
                </div>
                {/* Scrollable comments */}
                <div className="flex-1 overflow-y-auto max-h-[300px] space-y-2.5 pr-1">
                  {filteredComments.length === 0 ? (
                    <p className="text-xs text-[#A8A29E] text-center py-6">No comments in this period</p>
                  ) : (
                    filteredComments.map((c) => (
                      <div key={c.id} className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <div className="w-5 h-5 rounded-full bg-[#E7E5E4] flex items-center justify-center text-[8px] font-bold text-[#78716C]">
                              {c.user[0].toUpperCase()}
                            </div>
                            <span className="text-[11px] font-semibold text-[#292524]">{c.user}</span>
                          </div>
                          <span className="font-credit text-[9px] text-[#A8A29E]">
                            {c.daysAgo === 0 ? "today" : `${c.daysAgo}d ago`}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#78716C] leading-relaxed">{c.content}</p>
                        <div className="flex items-center gap-2">
                          <span className="flex items-center gap-1 text-[9px] text-[#A8A29E]"><ThumbsUp className="w-2.5 h-2.5" /> {c.upvotes}</span>
                          <span className="flex items-center gap-1 text-[9px] text-[#A8A29E]"><MessageCircle className="w-2.5 h-2.5" /> Reply</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Right: 2×2 Radar Charts */}
              <div className="sd-slide grid grid-cols-2 gap-3">
                {RADAR_CONFIGS.map((config, chartIdx) => {
                  const data = config.axes.map((axis, i) => ({ axis, value: activeSource.radarValues[chartIdx][i] }));
                  return (
                    <div key={config.title} className="rounded-2xl bg-white border border-[#E7E5E4] p-3 shadow-[0_2px_8px_rgba(41,37,36,0.03)]">
                      <p className="text-[11px] font-semibold text-[#292524] mb-0.5">{config.title}</p>
                      <ResponsiveContainer width="100%" height={160}>
                        <RadarChart data={data} cx="50%" cy="50%" outerRadius="68%">
                          <PolarGrid stroke="#E7E5E4" strokeWidth={0.5} />
                          <PolarAngleAxis dataKey="axis" tick={{ fill: "#A8A29E", fontSize: 8 }} />
                          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                          <Radar
                            dataKey="value"
                            stroke={config.color}
                            fill={config.color}
                            fillOpacity={0.15}
                            strokeWidth={2}
                            dot={{ r: 2, fill: config.color }}
                          />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  );
                })}
              </div>
            </div>
            </>) : (
            <>
              {/* Article view — articles from the selected source */}
              {ARTICLES.filter(a => a.source_id === activeSource.sourceId && a.article_id !== article.article_id).map((srcArticle) => {
                const srcParagraphs = srcArticle.article_text.split("\n\n");
                return (
                  <div key={srcArticle.article_id} className="space-y-5">
                    <div className="rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_2px_8px_rgba(41,37,36,0.03)] space-y-3">
                      <span className="inline-block px-2.5 py-1 rounded-md bg-[#C2724A]/10 font-credit text-[11px] font-semibold text-[#C2724A]">
                        {TOPIC_LABELS[srcArticle.topic]}
                      </span>
                      <h2 className="text-lg font-bold text-[#292524] leading-snug tracking-tight">
                        {srcArticle.headline}
                      </h2>
                      <div className="flex items-center gap-3 font-credit text-[10px] text-[#A8A29E]">
                        <span>{srcArticle.published_date ? new Date(srcArticle.published_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Unknown"}</span>
                        <span className="w-1 h-1 rounded-full bg-[#D6D3D1]" />
                        <span>{TOPIC_LABELS[srcArticle.topic]}</span>
                        <span className="w-1 h-1 rounded-full bg-[#D6D3D1]" />
                        <span>{activeSource.name}</span>
                      </div>
                    </div>
                    <div className="space-y-4">
                      {srcParagraphs.map((p, i) => (
                        <p
                          key={i}
                          className={`text-[15px] leading-[1.65] ${
                            p.startsWith('"') || p.startsWith('\u201c')
                              ? "italic text-[#292524]"
                              : "text-[#292524]"
                          }`}
                        >
                          {p}
                        </p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </>
            )}

          </div>
        </div>

        {/* ═══ SCENE 4 · Voting (3-step layered form) ═══ */}
        <div
          ref={votingRef}
          className="absolute inset-0 overflow-y-auto"
          style={{ opacity: 0, pointerEvents: "none" }}
        >
          <div className="vs-content px-6 py-5 space-y-5 pb-28 flex flex-col min-h-full">

            {/* Step dots */}
            <div className="flex items-center justify-center gap-2">
              <span className={`rounded-full transition-all ${voteStep > 1 ? "w-2 h-2 bg-[#0D9488]" : voteStep === 1 ? "w-2.5 h-2.5 bg-[#C2724A] ring-[3px] ring-[#C2724A]/20" : "w-2 h-2 bg-[#E7E5E4]"}`} />
              <span className={`rounded-full transition-all ${voteStep > 2 ? "w-2 h-2 bg-[#0D9488]" : voteStep === 2 ? "w-2.5 h-2.5 bg-[#C2724A] ring-[3px] ring-[#C2724A]/20" : "w-2 h-2 bg-[#E7E5E4]"}`} />
              <span className={`rounded-full transition-all ${voteStep > 3 ? "w-2 h-2 bg-[#0D9488]" : voteStep === 3 ? "w-2.5 h-2.5 bg-[#C2724A] ring-[3px] ring-[#C2724A]/20" : "w-2 h-2 bg-[#E7E5E4]"}`} />
              <span className="font-credit text-[10px] text-[#A8A29E] tracking-wider ml-2">Step {voteStep} of 3</span>
            </div>

            {/* ── STEP 1: Review Article ── */}
            {voteStep === 1 && !betLocked && (
              <>
                <div className="space-y-3">
                  <h2 className="text-xl font-bold text-[#292524] tracking-tight">Review Article</h2>
                </div>

                <div className="rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_6px_24px_rgba(41,37,36,0.06)] space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-[#C2724A]/10 font-credit text-[10px] font-bold text-[#C2724A] tracking-wider">
                      {TOPIC_LABELS[article.topic]}
                    </span>
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0D9488]/10">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                      <span className="font-credit text-[9px] font-bold text-[#0D9488]">LIVE</span>
                    </span>
                  </div>
                  <p className="text-[17px] font-bold text-[#292524] leading-snug tracking-tight">{article.headline}</p>
                  <div className="flex items-center gap-1.5 text-[#A8A29E]">
                    <Coins className="w-3.5 h-3.5" />
                    <span className="font-credit text-xs">{round.total_credits_staked.toLocaleString()} credits staked</span>
                  </div>
                </div>

                {/* Odds */}
                <div className="rounded-2xl bg-white border border-[#E7E5E4] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-credit text-[10px] font-semibold tracking-wider text-[#A8A29E]">CURRENT ODDS</span>
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0D9488]/10">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                      <span className="font-credit text-[9px] font-bold text-[#0D9488]">LIVE</span>
                    </span>
                  </div>
                  <div className="flex rounded-lg overflow-hidden bg-[#F1F1F1] h-8">
                    <div className="flex items-center justify-center bg-[#0D9488] transition-all" style={{ width: `${credPct}%` }}>
                      <span className="font-credit text-[10px] font-bold text-white">Credible {credPct}%</span>
                    </div>
                    <div className="flex items-center justify-center flex-1">
                      <span className="font-credit text-[10px] font-bold text-[#78716C]">{100 - credPct}%</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-credit text-[11px] text-[#A8A29E]"><Coins className="w-3 h-3" /> Total pool</span>
                    <span className="font-credit text-[11px] font-bold text-[#78716C]">{round.total_credits_staked.toLocaleString()} credits</span>
                  </div>
                </div>

                <div className="flex-1" />

                <button
                  onClick={() => goToStep(2)}
                  className="w-full flex items-center justify-center gap-2 h-[52px] rounded-lg bg-[#C2724A] text-white font-bold text-base active:scale-[0.98] transition-transform"
                >
                  Continue <ArrowRight className="w-[18px] h-[18px]" />
                </button>
              </>
            )}

            {/* ── STEP 2: Cast Your Vote ── */}
            {voteStep === 2 && !betLocked && (
              <>
                {/* Compact article bar */}
                <div className="flex items-center gap-2.5 rounded-xl bg-white border border-[#E7E5E4] px-3.5 py-2.5 shadow-[0_2px_8px_rgba(41,37,36,0.03)]">
                  <span className="px-2 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[10px] font-bold text-[#C2724A] shrink-0">
                    {TOPIC_LABELS[article.topic]}
                  </span>
                  <p className="text-[13px] font-semibold text-[#292524] truncate">{article.headline}</p>
                </div>

                {/* Vote section */}
                <div className="rounded-2xl bg-white border border-[#E7E5E4] p-5 space-y-4">
                  <div className="flex flex-col items-center gap-1.5">
                    <Scale className="w-8 h-8 text-[#C2724A]" />
                    <h2 className="text-lg font-bold text-[#292524] tracking-tight">What do you think?</h2>
                    <p className="font-credit text-[11px] text-[#A8A29E]">Choose your position on this article</p>
                  </div>
                  <div className="space-y-3">
                    <button
                      onClick={() => handleVoteChoice("credible")}
                      className="w-full flex items-center justify-center gap-2 h-14 rounded-lg bg-[#0D9488] text-white font-bold text-[15px] active:scale-[0.98] transition-transform"
                    >
                      <ShieldCheck className="w-5 h-5" /> Credible
                    </button>
                    <button
                      onClick={() => handleVoteChoice("not_credible")}
                      className="w-full flex items-center justify-center gap-2 h-14 rounded-lg bg-[#292524] text-white font-bold text-[15px] active:scale-[0.98] transition-transform"
                    >
                      <ShieldX className="w-5 h-5" /> Not Credible
                    </button>
                  </div>
                </div>

                <div className="flex-1" />

                {/* Small odds bar at bottom */}
                <div className="rounded-xl bg-white border border-[#E7E5E4] px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-credit text-[9px] font-semibold tracking-wider text-[#A8A29E]">CURRENT ODDS</span>
                    <span className="font-credit text-[9px] text-[#A8A29E]">{round.total_credits_staked.toLocaleString()} credits pooled</span>
                  </div>
                  <div className="flex rounded-lg overflow-hidden bg-[#F1F1F1] h-7">
                    <div className="flex items-center justify-center bg-[#0D9488] transition-all" style={{ width: `${credPct}%` }}>
                      <span className="font-credit text-[10px] font-bold text-white">Credible {credPct}%</span>
                    </div>
                    <div className="flex items-center justify-center flex-1">
                      <span className="font-credit text-[10px] font-bold text-[#78716C]">{100 - credPct}%</span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* ── STEP 3: Stake Amount (rendition varies) ── */}
            {voteStep === 3 && !betLocked && (
              <>
                {/* Compact article bar */}
                <div className="flex items-center gap-2.5 rounded-xl bg-white border border-[#E7E5E4] px-3.5 py-2.5 shadow-[0_2px_8px_rgba(41,37,36,0.03)]">
                  <span className="px-2 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[10px] font-bold text-[#C2724A] shrink-0">
                    {TOPIC_LABELS[article.topic]}
                  </span>
                  <p className="text-[13px] font-semibold text-[#292524] truncate">{article.headline}</p>
                </div>

                {/* Your vote badge */}
                <div className="flex items-center justify-center gap-2">
                  {selectedVote === "credible"
                    ? <><ShieldCheck className="w-4 h-4 text-[#0D9488]" /><span className="text-sm font-bold text-[#0D9488]">You voted: Credible</span></>
                    : <><ShieldX className="w-4 h-4 text-[#292524]" /><span className="text-sm font-bold text-[#292524]">You voted: Not Credible</span></>
                  }
                </div>

                {/* Stake card — visual rendition changes */}
                <div
                  className={`rounded-[20px] p-5 space-y-4 transition-all duration-500 ${
                    stakeTier === "high"
                      ? "bg-[#FFFBF7] border-[1.5px] border-[#C2724A]/25 shadow-[0_12px_32px_rgba(194,114,74,0.12),0_4px_8px_rgba(194,114,74,0.08),0_0_0_1px_rgba(184,147,90,0.08)]"
                      : stakeTier === "mid"
                      ? "bg-white border border-[#E7E5E4] shadow-[0_8px_24px_rgba(41,37,36,0.06),0_2px_6px_rgba(41,37,36,0.03)]"
                      : "bg-white border border-[#E7E5E4] shadow-[0_4px_12px_rgba(41,37,36,0.02),0_1px_3px_rgba(41,37,36,0.01)]"
                  }`}
                >
                  {/* High stakes badge */}
                  {stakeTier === "high" && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#C2724A] to-[#B8935A] w-fit">
                      <Flame className="w-3 h-3 text-white" />
                      <span className="font-credit text-[9px] font-bold tracking-wider text-white">HIGH STAKES</span>
                    </div>
                  )}

                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-[#C2724A]/10 flex items-center justify-center">
                        <Coins className={`w-4 h-4 ${stakeTier === "high" ? "text-[#C2724A]" : stakeTier === "mid" ? "text-[#C2724A]" : "text-[#A8A29E]"}`} />
                      </div>
                      <span className="text-base font-bold text-[#292524]">Stake Amount</span>
                    </div>
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F1F1]">
                      <Wallet className="w-3 h-3 text-[#A8A29E]" />
                      <span className="font-credit text-[11px] font-semibold text-[#78716C]">{user.credits.toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Input area — rendition styling */}
                  <div
                    className={`flex items-center justify-between h-16 px-4 transition-all duration-500 ${
                      stakeTier === "high"
                        ? "rounded-[18px] bg-[#FEF7F0] border-2 border-[#C2724A]"
                        : stakeTier === "mid"
                        ? "rounded-2xl bg-[#FAFAF9] border-[1.5px] border-[#D6D3D1]"
                        : "rounded-2xl bg-[#FAFAF9] border border-[#E7E5E4]"
                    }`}
                  >
                    <button onClick={() => setStakeAmount(Math.max(1, stakeAmount - 10))} className="w-9 h-9 rounded-[10px] bg-white border border-[#E7E5E4] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-center text-[#78716C] hover:text-[#292524] transition-colors">
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="flex items-center gap-1.5">
                      <Coins className={`w-5 h-5 transition-colors duration-500 ${stakeTier === "high" ? "text-[#C2724A]" : stakeTier === "mid" ? "text-[#C2724A]" : "text-[#A8A29E]"}`} />
                      <span className={`font-credit font-bold tracking-tight transition-all duration-500 ${
                        stakeTier === "high" ? "text-[32px] text-[#292524]" : stakeTier === "mid" ? "text-[28px] text-[#292524]" : "text-2xl text-[#78716C]"
                      }`}>{stakeAmount}</span>
                    </div>
                    <button onClick={() => setStakeAmount(Math.min(CURRENT_USER.credits, stakeAmount + 10))} className="w-9 h-9 rounded-[10px] bg-white border border-[#E7E5E4] shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex items-center justify-center text-[#78716C] hover:text-[#292524] transition-colors">
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Quick amounts */}
                  <div className="flex gap-2">
                    {[10, 25, 50, 100, 250].map((amt) => {
                      const isActive = stakeAmount === amt;
                      const isHighAmt = amt >= 250;
                      return (
                        <button
                          key={amt}
                          onClick={() => setStakeAmount(Math.min(CURRENT_USER.credits, amt))}
                          className={`flex-1 py-2.5 rounded-[10px] font-credit text-[13px] font-semibold transition-all ${
                            isActive && isHighAmt
                              ? "bg-[#B8935A]/10 text-[#B8935A] border-[1.5px] border-[#B8935A]"
                              : isActive
                              ? "bg-[#C2724A]/10 text-[#C2724A] border-[1.5px] border-[#C2724A]"
                              : "bg-[#F1F1F1] text-[#A8A29E]"
                          }`}
                        >
                          {amt}
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setStakeAmount(CURRENT_USER.credits)}
                      className={`flex-1 py-2.5 rounded-[10px] font-credit text-[13px] font-bold tracking-wide transition-all ${
                        stakeAmount === CURRENT_USER.credits
                          ? "bg-gradient-to-r from-[#C2724A] to-[#B8935A] text-white border-[1.5px] border-transparent shadow-[0_2px_8px_rgba(194,114,74,0.3)]"
                          : "bg-[#F1F1F1] text-[#A8A29E]"
                      }`}
                    >
                      ALL IN
                    </button>
                  </div>

                  {/* Payout info — rendition styling */}
                  <div className={`flex items-center justify-between px-4 transition-all duration-500 ${
                    stakeTier === "high" ? "py-3.5 rounded-[14px] bg-[#0D9488]/10" : "py-3 rounded-xl bg-[#0D9488]/10"
                  }`}>
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
                      <span className="text-[13px] font-medium text-[#0D9488]">Potential payout</span>
                    </div>
                    <span className={`font-credit font-bold text-[#0D9488] transition-all duration-500 ${stakeTier === "high" ? "text-[15px]" : "text-sm"}`}>
                      {potentialPayout} credits
                    </span>
                  </div>

                  <p className="text-[10px] text-[#A8A29E] text-center leading-relaxed">
                    Credits will be locked until the round settles.
                  </p>
                </div>

                <div className="flex-1" />

                {/* Confirm button — rendition styling */}
                <button
                  onClick={() => {
                    if (selectedVote && round) {
                      placeVoteMutation.mutate(
                        {
                          roundId: round.round_id,
                          userId: user.userId,
                          choice: selectedVote,
                          creditsStaked: stakeAmount,
                        },
                        {
                          onSuccess: () => setBetLocked(true),
                          onError: () => setBetLocked(true), // show locked UI even on error for demo
                        }
                      );
                    } else {
                      setBetLocked(true);
                    }
                  }}
                  className={`w-full flex items-center justify-center gap-2 font-bold text-white active:scale-[0.98] transition-all duration-500 ${
                    stakeTier === "high"
                      ? "h-[58px] rounded-2xl text-[17px] shadow-[0_6px_20px_rgba(194,114,74,0.25),0_2px_6px_rgba(184,147,90,0.2)]"
                      : stakeTier === "mid"
                      ? "h-[54px] rounded-[14px] text-base shadow-[0_4px_12px_rgba(194,114,74,0.2),0_1px_3px_rgba(194,114,74,0.1)]"
                      : "h-[54px] rounded-[14px] text-base shadow-[0_2px_6px_rgba(168,162,158,0.15)]"
                  }`}
                  style={{
                    background: stakeTier === "high"
                      ? "linear-gradient(180deg, #B8935A 0%, #C2724A 50%, #B8935A 100%)"
                      : stakeTier === "mid"
                      ? "linear-gradient(180deg, #C2724A 0%, #B8935A 100%)"
                      : "linear-gradient(180deg, #A8A29E 0%, #D6D3D1 100%)",
                  }}
                >
                  {stakeTier === "high" ? <Zap className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  {stakeTier === "high" ? `Lock In ${stakeAmount} Credits` : "Confirm & Lock Bet"}
                </button>
              </>
            )}

            {/* ── Bet Locked confirmation ── */}
            {betLocked && (
              <div className="rounded-2xl bg-white border border-[#E7E5E4] p-8 shadow-[0_4px_16px_rgba(41,37,36,0.03)] text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-[#0D9488]/15 border-2 border-[#0D9488] flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-7 h-7 text-[#0D9488]" />
                </div>
                <h2 className="text-xl font-bold text-[#292524]">Bet Locked!</h2>
                <p className="text-sm text-[#78716C]">
                  {stakeAmount} credits on <span className="font-semibold" style={{ color: selectedVote === "credible" ? "#0D9488" : "#292524" }}>
                    {selectedVote === "credible" ? "Credible" : "Not Credible"}
                  </span>
                </p>
                <p className="text-xs text-[#A8A29E]">Results will be revealed when the round closes</p>
              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  );
}
