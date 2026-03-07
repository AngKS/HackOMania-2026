"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import {
  Trophy,
  Coins,
  ShieldCheck,
  ShieldX,
  Globe,
  Check,
  ChevronDown,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Eye,
  List,
} from "lucide-react";
import {
  getSettledRounds,
  getArticle,
  getSource,
  getUserVote,
} from "@/lib/data/fake";
import { useUser } from "@/lib/user-context";
import {
  playWhoosh,
  playPop,
  playDing,
  playDrumroll,
  playCoin,
  playVictory,
  playLoss,
  playCountTick,
  playTick,
} from "@/lib/sounds";
import type { Round, Vote, VoteChoice } from "@/lib/schemas";

// ── Helpers ──

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function getNetCredits(vote: Vote): number {
  if (vote.is_correct) return (vote.payout_received ?? 0) - vote.credits_staked;
  return -vote.credits_staked;
}

const CHOICE_LABELS: Record<VoteChoice, string> = {
  credible: "Credible",
  mostly_credible: "Mostly Credible",
  misleading: "Misleading",
  not_credible: "Not Credible",
  satire: "Satire",
};

// ── Transition helper ──
function anim(visible: boolean, from: string = "translate-y-4") {
  return visible
    ? "opacity-100 translate-x-0 translate-y-0 scale-100"
    : `opacity-0 ${from} scale-100`;
}

// ── Shared Components ──

function StepDots({ total, active }: { total: number; active: number }) {
  return (
    <div className="flex items-center gap-2 justify-center">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={`rounded-full transition-all duration-300 ${
            i === active ? "w-2.5 h-2.5 bg-[#C2724A] shadow-[0_0_8px_rgba(194,114,74,0.4)]" : "w-2 h-2 bg-[#E7E5E4]"
          }`}
        />
      ))}
    </div>
  );
}

function Header({ onSkip }: { onSkip?: () => void }) {
  const { user } = useUser();
  return (
    <header className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4] bg-[#FAFAF9]">
      <span className="text-2xl font-bold text-[#292524] tracking-tight">TruthStake</span>
      <div className="flex items-center gap-3">
        {onSkip && (
          <button
            onClick={onSkip}
            className="px-3 py-1.5 rounded-full text-xs font-medium text-[#78716C] hover:text-[#292524] hover:bg-[#F1F1F1] transition-colors"
          >
            Skip
          </button>
        )}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F1F1] border border-[#E7E5E4]">
          <Coins className="w-4 h-4 text-[#C2724A]" />
          <span className="font-credit text-sm font-bold text-[#292524]">
            {user.credits.toLocaleString()}
          </span>
        </div>
      </div>
    </header>
  );
}

function ArticleCard({ round }: { round: Round }) {
  const article = getArticle(round.article_id);
  const source = article ? getSource(article.source_id) : null;
  if (!article) return null;
  return (
    <div className="rounded-2xl bg-white border border-[#E7E5E4] shadow-[0_8px_24px_rgba(41,37,36,0.07),0_2px_8px_rgba(41,37,36,0.03)] p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0D9488]/25">
          <Check className="w-3 h-3 text-[#0D9488]" />
          <span className="font-credit text-[10px] font-semibold text-[#0D9488]">Settled</span>
        </div>
        <span className="font-credit text-xs text-[#A8A29E]">{timeAgo(round.closes_at)}</span>
      </div>
      <h3 className="text-lg font-bold text-[#292524] leading-snug tracking-tight">
        {article.headline}
      </h3>
      {source && (
        <div className="flex items-center gap-2 mt-3 text-[#78716C]">
          <Globe className="w-4 h-4 text-[#A8A29E]" />
          <span className="font-credit text-xs">Source: {source.name}</span>
        </div>
      )}
      <div className="h-px bg-[#E7E5E4] mt-3" />
    </div>
  );
}

// ── Step 0: Conclude Screen ──

function ConcludeScreen({ onStart }: { onStart: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => { setTimeout(() => setShow(true), 100); }, []);

  const settledRounds = getSettledRounds();
  const latestRound = settledRounds[settledRounds.length - 1];

  return (
    <div
      className="flex-1 flex flex-col items-center justify-center px-6 cursor-pointer"
      onClick={onStart}
    >
      <div className={`mb-8 transition-all duration-700 ease-out ${show ? "opacity-100 scale-100" : "opacity-0 scale-50"}`}>
        <Trophy className="w-20 h-20 text-[#B8935A]" strokeWidth={1.5} />
      </div>
      <div className={`text-center mb-3 transition-all duration-500 delay-300 ease-out ${anim(show)}`}>
        <h1 className="text-[32px] font-bold text-[#292524] tracking-tight leading-tight">
          Round {settledRounds.length + 4} Concluded
        </h1>
      </div>
      <div className={`mb-2 transition-all duration-400 delay-500 ease-out ${anim(show)}`}>
        <p className="font-credit text-[13px] text-[#78716C]">
          {latestRound ? formatDate(latestRound.closes_at) : formatDate(new Date().toISOString())}
        </p>
      </div>
      <div className={`mb-12 transition-all duration-400 delay-700 ease-out ${anim(show)}`}>
        <p className="text-[15px] text-[#A8A29E]">Here are your results.</p>
      </div>
      <div className={`transition-all duration-500 delay-1000 ease-out ${anim(show)}`}>
        <p className="text-[13px] text-[#C2724A] font-medium animate-pulse">Tap to reveal</p>
      </div>
    </div>
  );
}

// ── Reveal Flow ──
// Sub-states:
// 0: initial
// 1: article card + label slide in
// 2: vote badge pops
// 3: stake slides in from right
// 4: community vote slides up + bar animates
// 5: "Show My Result" button appears
// 6: vote/stake/community slide LEFT, gacha slides in from RIGHT
// 7: gacha resolves, then slides LEFT, final result slides in from RIGHT

function RevealFlow({
  round,
  vote,
  onComplete,
}: {
  round: Round;
  vote: Vote;
  onComplete: () => void;
}) {
  const [sub, setSub] = useState(0);

  const slotStripRef = useRef<HTMLDivElement>(null);
  const totalPool = round.total_credits_staked;
  const crediblePct = totalPool > 0 ? Math.round((round.credible_credits / totalPool) * 100) : 50;
  const isWin = vote.is_correct === true;
  const netCredits = getNetCredits(vote);
  const isCredibleResult = round.result === "credible" || round.result === "mostly_credible";

  // Auto-advance chain: 0 → 1 → 2 → 3 → 4 → 5 (wait for button)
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

  // Community bar width + percentage animation
  const [displayCredPct, setDisplayCredPct] = useState(50);
  const communityBarRef = useRef<HTMLDivElement>(null);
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
      // smooth cubic-bezier ease-in-out
      const eased = t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const precise = startPct + (endPct - startPct) * eased;
      // drive bar width at sub-pixel precision via DOM
      if (communityBarRef.current) {
        communityBarRef.current.style.width = `${100 - precise}%`;
      }
      // only re-render when the rounded integer changes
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

  // Slot machine animation (sub 6)
  useEffect(() => {
    if (sub !== 6) return;
    playDrumroll(3);
    // Only credible/not_credible, alternating
    const itemWidth = 160;
    const totalItems = 40; // 20 pairs
    const resultIsCredible = isCredibleResult;
    // Land on even index for credible, odd for not_credible
    const landIdx = resultIsCredible ? (totalItems - 2) : (totalItems - 1);
    const targetX = -(landIdx * itemWidth + itemWidth / 2);

    if (slotStripRef.current) {
      gsap.fromTo(slotStripRef.current, { x: -(itemWidth / 2) }, {
        x: targetX, duration: 3.5, ease: "power3.out",
        onUpdate() { if (Math.random() < 0.1) playTick(); },
      });
    }

    const t = setTimeout(() => { playDing(); setSub(7); }, 4000);
    return () => clearTimeout(t);
  }, [sub, isCredibleResult]);

  // Credit counter for final result (sub 7)
  const [displayCredits, setDisplayCredits] = useState(0);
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
      const eased = 1 - Math.pow(1 - t, 2);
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

  // Build slot items: alternating credible / not_credible
  const slotItems: VoteChoice[] = Array.from({ length: 40 }, (_, i) =>
    i % 2 === 0 ? "credible" : "not_credible"
  );

  const T = "transition-all duration-500 ease-out";
  const TFAST = "transition-all duration-300 ease-out";
  const TBOUNCE = "transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]";

  // Panel state: 0 = vote/stake/community, 1 = gacha, 2 = final result
  const panel = sub < 6 ? 0 : sub === 6 ? 1 : 2;
  const slideStyle = (targetPanel: number): React.CSSProperties => ({
    transition: "transform 700ms cubic-bezier(0.32,0.72,0,1), opacity 500ms ease-out",
    transform: panel === targetPanel ? "translateX(0)" : panel > targetPanel ? "translateX(-110%)" : "translateX(110%)",
    opacity: panel === targetPanel ? 1 : 0,
  });

  return (
    <div className="flex-1 flex flex-col overflow-hidden"
      style={{ background: "linear-gradient(180deg, rgba(194,114,74,0.06) 0%, rgba(250,250,249,0) 40%)" }}
    >
      {/* "YOU BETTED ON:" label - always visible from sub 1, stays during gacha/final */}
      <div className={`px-6 pt-5 mb-3 ${T} ${sub >= 1 && sub < 6 ? "opacity-100 translate-x-0" : sub >= 6 ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-8"}`}>
        <span className="font-credit text-[11px] font-semibold text-[#78716C] tracking-[1px]">YOU BETTED ON:</span>
      </div>

      {/* Article Card - always stays visible */}
      <div className={`px-6 mb-4 ${T} ${sub >= 1 ? "opacity-100 translate-x-0" : "opacity-0 translate-x-24"}`}>
        <ArticleCard round={round} />
      </div>

      {/* === Swappable panels area === */}
      <div className="flex-1 relative overflow-hidden">
      {/* === Sliding container for vote/stake/community === */}
      <div className="px-6" style={slideStyle(0)}>
        {/* Vote + Stake badges row */}
        <div className={`flex items-start gap-4 justify-center mb-4 ${T} ${sub >= 2 ? "opacity-100" : "opacity-0"}`}>
          {/* Vote badge */}
          <div className="text-center">
            <p className={`text-sm font-semibold text-[#292524] mb-2 ${TFAST} ${sub >= 2 ? "opacity-100" : "opacity-0"}`}>
              You Voted
            </p>
            <div className={`${TBOUNCE} ${sub >= 2 ? "opacity-100 scale-100" : "opacity-0 scale-0"}`}>
              <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm border-2 bg-[#0D9488] text-white border-[#0D9488]">
                <ShieldCheck className="w-4 h-4" />
                {CHOICE_LABELS[vote.vote_choice]}
              </div>
            </div>
          </div>

          {/* Sparkles */}
          <div className={`${TFAST} delay-500 ${sub >= 2 && sub < 6 ? "opacity-60" : "opacity-0"}`}>
            <Sparkles className="w-4 h-4 text-[#0D9488] mt-8" />
          </div>

          {/* Stake badge */}
          <div className={`text-center ${T} ${sub >= 3 ? "opacity-100 translate-x-0" : "opacity-0 translate-x-12"}`}>
            <p className="text-sm font-semibold text-[#292524] mb-2">and Staked</p>
            <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C2724A]/10 border-2 border-[#C2724A] text-[#C2724A] font-bold text-sm">
              <Coins className="w-4 h-4" />
              {vote.credits_staked}
            </div>
          </div>
        </div>

        {/* Community vote section */}
        <div className={`${T} ${sub >= 4 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"}`}>
          <p className="font-credit text-[10px] font-medium tracking-[0.1em] text-[#A8A29E] mb-3">COMMUNITY VOTE</p>
          <div className="flex rounded overflow-hidden bg-[#F1F1F1] h-8 mb-2">
            <div className="flex items-center justify-center flex-1 bg-[#E7E5E4]">
              <span className="font-credit text-[11px] text-[#A8A29E]">{displayCredPct}%</span>
            </div>
            <div
              ref={communityBarRef}
              className="flex items-center justify-center bg-[#292524]"
              style={{ width: `${100 - displayCredPct}%` }}
            >
              <span className="font-credit text-[11px] font-semibold text-white">
                {100 - displayCredPct}% Not Credible
              </span>
            </div>
          </div>
          <p className={`text-[13px] text-[#A8A29E] ${TFAST} ${sub >= 4 ? "opacity-100" : "opacity-0"}`}>
            The community has spoken!
          </p>

          {/* Show My Result button */}
          <button
            className={`w-full mt-5 py-3.5 rounded-xl bg-[#C2724A] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(194,114,74,0.3)] active:scale-[0.98] transition-all duration-500 ${sub === 5 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
            onClick={() => { playWhoosh(); setSub(6); }}
            disabled={sub !== 5}
          >
            <ArrowRight className="w-4 h-4" />
            Show My Result
          </button>
        </div>
      </div>

      {/* === Gacha / Slot machine - slides in from right, then slides left === */}
      <div className="absolute inset-0 px-6 flex items-center justify-center"
        style={slideStyle(1)}
      >
        <div className="flex flex-col items-center gap-6 w-full">
          <div className="text-center">
            <p className="font-credit text-xs font-bold tracking-[2px] text-[#C2724A] mb-3">THE VERDICT IS ...</p>
            <ChevronDown className="w-5 h-5 text-[#C2724A] mx-auto animate-bounce" />
          </div>

          {/* Slot container with gradient fades */}
          <div className="w-full h-20 rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden relative shadow-[0_8px_24px_rgba(41,37,36,0.07),0_2px_4px_rgba(41,37,36,0.03)]">
            {/* Left fade */}
            <div className="absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-white to-transparent z-20 pointer-events-none" />
            {/* Right fade */}
            <div className="absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-white to-transparent z-20 pointer-events-none" />

            <div
              ref={slotStripRef}
              className="flex items-center h-full absolute left-1/2"
              style={{ width: `${slotItems.length * 160}px` }}
            >
              {slotItems.map((choice, i) => {
                const isActive = i === slotItems.length - 2 && isCredibleResult || i === slotItems.length - 1 && !isCredibleResult;
                const isCredible = choice === "credible";
                return (
                  <div key={i} className="flex-none w-[160px] h-full flex items-center justify-center">
                    <span className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold ${
                      isCredible
                        ? "text-[#0D9488]"
                        : "text-[#A8A29E]"
                    }`}
                      style={{ opacity: 0.3 }}
                    >
                      {isCredible
                        ? <ShieldCheck className="w-5 h-5" />
                        : <ShieldX className="w-5 h-5" />
                      }
                      {CHOICE_LABELS[choice]}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Center highlight frame */}
            <div className="absolute inset-y-1 left-1/2 -translate-x-1/2 w-[164px] border-2 border-[#0D9488] rounded-xl pointer-events-none z-10 bg-[#0D9488]/5" />
          </div>

          <p className="text-[11px] font-credit tracking-[0.5px] text-[#A8A29E]">
            Slowing down...
          </p>
        </div>
      </div>

      {/* === Final Result - slides in from right === */}
      <div className="absolute inset-0 px-6 flex items-center justify-center overflow-y-auto"
        style={slideStyle(2)}
      >
        <div className="flex flex-col items-center gap-5 w-full">
          <p className={`font-credit text-xs font-bold tracking-[2px] text-[#A8A29E] ${TFAST} delay-200 ${sub >= 7 ? "opacity-100" : "opacity-0"}`}>
            THE RESULT
          </p>

          {/* Big result badge */}
          <div className={`flex flex-col items-center gap-2.5 px-12 py-6 rounded-[20px] ${
            isCredibleResult
              ? "bg-[#0D9488] shadow-[0_0_32px_rgba(13,148,136,0.3)]"
              : "bg-[#292524] shadow-[0_0_32px_rgba(41,37,36,0.3)]"
          } ${TBOUNCE} delay-300 ${sub >= 7 ? "opacity-100 scale-100" : "opacity-0 scale-50"}`}>
            {isCredibleResult
              ? <ShieldCheck className="w-9 h-9 text-white" />
              : <ShieldX className="w-9 h-9 text-white" />
            }
            <span className="text-2xl font-bold text-white tracking-[1px]">
              {isCredibleResult ? "CREDIBLE" : "NOT CREDIBLE"}
            </span>
          </div>

          {/* Won/lost text */}
          <p className={`text-lg font-bold ${isWin ? "text-[#0D9488]" : "text-[#C2724A]"} ${TBOUNCE} delay-500 ${sub >= 7 ? "opacity-100 scale-100" : "opacity-0 scale-50"}`}>
            {isWin ? "You won!" : "You lost!"}
          </p>

          {/* Credit row - matches Pencil design */}
          <div className={`w-full flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl ${
            isWin
              ? "bg-[#0D9488]/10 border border-[#0D9488]/30 shadow-[0_4px_16px_rgba(13,148,136,0.12)]"
              : "bg-[#C2724A]/10 border border-[#C2724A]/30 shadow-[0_4px_16px_rgba(194,114,74,0.12)]"
          } ${T} delay-700 ${sub >= 7 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
            <Coins className={`w-7 h-7 ${isWin ? "text-[#0D9488]" : "text-[#C2724A]"}`} />
            <span className={`font-credit text-[32px] font-extrabold tracking-tight ${isWin ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
              {isWin ? "+" : "-"}{displayCredits}
            </span>
            <span className={`text-base font-semibold ${isWin ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
              credits
            </span>
          </div>

          <p className={`text-xs text-[#A8A29E] text-center ${TFAST} delay-1000 ${sub >= 7 ? "opacity-100" : "opacity-0"}`}>
            {isWin ? "Your vote matched the verified result" : "Better luck next time!"}
          </p>
        </div>
      </div>
      </div>

      {/* Step dots */}
      <div className="py-4">
        <StepDots total={6} active={Math.min(sub, 5)} />
      </div>
    </div>
  );
}

// ── Summary Screen ──

function SummaryScreen({
  skipAnimation,
  onViewDetails,
  onBackToResults,
}: {
  skipAnimation?: boolean;
  onViewDetails: () => void;
  onBackToResults: () => void;
}) {
  const settledRounds = getSettledRounds();
  const userRounds = settledRounds
    .map((r) => ({ round: r, vote: getUserVote(r.round_id) }))
    .filter((x): x is { round: Round; vote: Vote } => x.vote !== undefined);

  const totalNet = userRounds.reduce((sum, { vote }) => sum + getNetCredits(vote), 0);
  const isPositive = totalNet >= 0;

  const [show, setShow] = useState(!!skipAnimation);
  const [displayCredits, setDisplayCredits] = useState(skipAnimation ? Math.abs(totalNet) : 0);
  const wins = userRounds.filter(({ vote }) => vote.is_correct === true).length;
  const losses = userRounds.length - wins;
  const winRate = userRounds.length > 0 ? Math.round((wins / userRounds.length) * 100) : 0;

  useEffect(() => {
    if (skipAnimation) return;
    playWhoosh();
    setTimeout(() => setShow(true), 50);

    const abs = Math.abs(totalNet);
    if (abs === 0) return;

    const start = performance.now();
    const delay = 800;
    const duration = 1500;
    let raf: number;

    function tick(now: number) {
      const elapsed = now - start - delay;
      if (elapsed < 0) { raf = requestAnimationFrame(tick); return; }
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 2);
      const val = Math.round(eased * abs);
      setDisplayCredits(val);
      if (Math.random() < 0.2) playCountTick(val / abs * 10);
      if (t < 1) { raf = requestAnimationFrame(tick); }
      else { setDisplayCredits(abs); playCoin(); }
    }
    raf = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(raf);
  }, [totalNet, skipAnimation]);

  const T = "transition-all duration-500 ease-out";

  return (
    <div className={`flex-1 flex flex-col px-6 pt-4 pb-6 overflow-y-auto ${T} ${show ? "opacity-100 translate-x-0" : "opacity-0 translate-x-16"}`}>
      {/* Title */}
      <div className="mb-5">
        <h2 className="text-xl font-bold text-[#292524] tracking-tight">
          Round {settledRounds.length + 4} Results
        </h2>
        <p className="font-credit text-xs text-[#78716C] mt-1">{formatDate(new Date().toISOString())}</p>
      </div>

      {/* Overall card - matches Pencil design with green border */}
      <div className={`rounded-[20px] p-6 mb-6 border ${
        isPositive
          ? "border-[#0D9488] bg-gradient-to-b from-[#0D9488]/10 to-transparent"
          : "border-[#C2724A] bg-gradient-to-b from-[#C2724A]/10 to-transparent"
      }`}>
        <p className="font-credit text-[10px] font-bold tracking-[1.5px] text-[#A8A29E] mb-1">OVERALL</p>
        <p className={`text-4xl font-bold ${isPositive ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
          {isPositive ? "+" : "-"}{displayCredits} credits
        </p>
        <div className={`flex gap-3 mt-4 ${T} delay-500 ${show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
          <div className="flex-1 rounded-lg bg-[#0D9488]/15 p-3">
            <p className="font-credit text-[9px] font-bold tracking-wider text-[#0D9488]">WON</p>
            <p className="font-credit text-sm font-bold text-[#0D9488] mt-0.5">{wins} round{wins !== 1 ? "s" : ""}</p>
          </div>
          <div className="flex-1 rounded-lg bg-[#C2724A]/10 p-3">
            <p className="font-credit text-[9px] font-bold tracking-wider text-[#C2724A]">LOST</p>
            <p className="font-credit text-sm font-bold text-[#C2724A] mt-0.5">{losses} round{losses !== 1 ? "s" : ""}</p>
          </div>
        </div>
        <p className="text-xs text-[#78716C] mt-3 text-center">Your vote was right {winRate}% of the time</p>
      </div>

      {/* Rounds list */}
      <p className="font-credit text-[11px] font-semibold tracking-[1px] text-[#A8A29E] mb-3">YOUR ROUNDS</p>
      <div className="space-y-3 mb-6">
        {userRounds.map(({ round: r, vote: v }, idx) => {
          const art = getArticle(r.article_id);
          if (!art) return null;
          const net = getNetCredits(v);
          const won = v.is_correct === true;
          return (
            <div
              key={r.round_id}
              className={`flex items-center justify-between p-4 rounded-2xl bg-white border border-[#E7E5E4] ${T} ${show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
              style={{ transitionDelay: `${600 + idx * 100}ms` }}
            >
              <div className="flex-1 min-w-0 mr-3">
                <p className="text-sm font-bold text-[#292524] truncate leading-snug">{art.headline}</p>
                <p className="font-credit text-[11px] text-[#A8A29E] mt-1">
                  {CHOICE_LABELS[v.vote_choice]} &middot; {v.credits_staked} credits
                </p>
              </div>
              <div className="text-right flex-shrink-0">
                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${won ? "bg-[#0D9488]/15 text-[#0D9488]" : "bg-[#C2724A]/10 text-[#C2724A]"}`}>
                  {won ? "Won" : "Lost"}
                </span>
                <p className={`font-credit text-sm font-bold mt-1 ${won ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
                  {net >= 0 ? "+" : ""}{net}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Buttons - matches Pencil: View Details (outline) + Back to Results (coral) */}
      <div className={`flex flex-col gap-3 mt-auto ${T} delay-1000 ${show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
        <button
          onClick={onViewDetails}
          className="w-full h-12 rounded-lg bg-white border border-[#E7E5E4] text-sm font-semibold text-[#78716C] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
        >
          <List className="w-4 h-4" />
          View Details
        </button>
        <button
          onClick={onBackToResults}
          className="w-full h-12 rounded-lg bg-[#C2724A] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(194,114,74,0.25)] active:scale-[0.98] transition-transform"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Results
        </button>
      </div>
    </div>
  );
}

// ── Other Results Screen ──

function OtherResultsScreen({
  onBack,
  onBackToResults,
}: {
  onBack: () => void;
  onBackToResults: () => void;
}) {
  const [show, setShow] = useState(false);
  useEffect(() => { playWhoosh(); setTimeout(() => setShow(true), 50); }, []);

  const settledRounds = getSettledRounds();
  const userRounds = settledRounds
    .map((r) => ({ round: r, vote: getUserVote(r.round_id) }))
    .filter((x): x is { round: Round; vote: Vote } => x.vote !== undefined);

  const T = "transition-all duration-500 ease-out";

  return (
    <div className={`flex-1 flex flex-col px-6 pt-4 pb-6 overflow-y-auto ${T} ${show ? "opacity-100 translate-x-0" : "opacity-0 translate-x-16"}`}>
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-[#C2724A] text-sm font-medium mb-4 self-start active:scale-[0.98] transition-transform"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <h2 className="text-base font-bold text-[#292524] mb-4">Your other results:</h2>

      <div className="space-y-4 mb-6">
        {userRounds.map(({ round: r, vote: v }) => {
          const art = getArticle(r.article_id);
          const src = art ? getSource(art.source_id) : null;
          if (!art) return null;
          const tp = r.total_credits_staked;
          const cp = tp > 0 ? Math.round((r.credible_credits / tp) * 100) : 50;
          const isCred = r.result === "credible" || r.result === "mostly_credible";
          const won = v.is_correct === true;
          const net = getNetCredits(v);

          return (
            <div key={r.round_id} className="rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_4px_16px_rgba(41,37,36,0.03)] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0D9488]/20">
                  <Check className="w-3 h-3 text-[#0D9488]" />
                  <span className="font-credit text-[10px] font-semibold text-[#0D9488]">Settled</span>
                </div>
                <span className="font-credit text-xs text-[#A8A29E]">{timeAgo(r.closes_at)}</span>
              </div>
              <h3 className="text-base font-bold text-[#292524] leading-snug tracking-tight">{art.headline}</h3>
              {src && (
                <div className="flex items-center gap-2 text-[#78716C]">
                  <Globe className="w-3.5 h-3.5 text-[#A8A29E]" />
                  <span className="font-credit text-xs">Source: {src.name}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                {isCred
                  ? <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
                  : <ShieldX className="w-4 h-4 text-[#C2724A]" />
                }
                <span className={`font-credit text-xs font-semibold ${isCred ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
                  {isCred ? "Verified Credible" : "Not Credible"}
                </span>
              </div>
              <div className="flex gap-2">
                <div className="flex-1 rounded-lg bg-[#F1F1F1] p-3">
                  <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E]">YOUR VOTE</p>
                  <p className="font-credit text-sm font-bold text-[#C2724A] mt-1">{CHOICE_LABELS[v.vote_choice]}</p>
                </div>
                <div className="flex-1 rounded-lg bg-[#F1F1F1] p-3">
                  <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E]">STAKED</p>
                  <p className="font-credit text-sm font-bold text-[#292524] mt-1">{v.credits_staked}</p>
                </div>
                <div className={`flex-1 rounded-lg p-3 ${won ? "bg-[#0D9488]/15" : "bg-[#C2724A]/10"}`}>
                  <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E]">PAYOUT</p>
                  <p className={`font-credit text-sm font-bold mt-1 ${won ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
                    {net >= 0 ? "+" : ""}{net}
                  </p>
                </div>
              </div>
              <div>
                <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E] mb-1.5">COMMUNITY VOTE</p>
                <div className="flex rounded overflow-hidden bg-[#F1F1F1] h-6">
                  {isCred ? (
                    <>
                      <div className="flex items-center justify-center bg-[#0D9488]" style={{ width: `${cp}%` }}>
                        <span className="font-credit text-[10px] font-semibold text-white">{cp}% Credible</span>
                      </div>
                      <div className="flex items-center justify-center flex-1">
                        <span className="font-credit text-[10px] text-[#A8A29E]">{100 - cp}%</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-center bg-[#E7E5E4]" style={{ width: `${cp}%` }}>
                        <span className="font-credit text-[10px] text-[#A8A29E]">{cp}%</span>
                      </div>
                      <div className="flex items-center justify-center flex-1 bg-[#292524]">
                        <span className="font-credit text-[10px] font-semibold text-white">{100 - cp}% Not Credible</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={onBackToResults}
        className="w-full py-3 rounded-xl bg-[#F1F1F1] border border-[#E7E5E4] text-sm font-medium text-[#292524] flex items-center justify-center gap-2 mt-auto active:scale-[0.98] transition-transform"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Results
      </button>
    </div>
  );
}

// ── Main Page ──

export default function ResultsRevealPage() {
  const router = useRouter();
  const [step, setStep] = useState<"conclude" | "reveal" | "summary" | "details">("conclude");
  const summarySeen = useRef(false);

  const settledRounds = getSettledRounds();
  const userRounds = settledRounds
    .map((r) => ({ round: r, vote: getUserVote(r.round_id) }))
    .filter((x): x is { round: Round; vote: Vote } => x.vote !== undefined);

  const featuredRound = userRounds[0];

  const handleBackToResults = useCallback(() => {
    sessionStorage.setItem("truthstake_reveal_seen", "1");
    router.push("/results");
  }, [router]);

  if (!featuredRound) {
    handleBackToResults();
    return null;
  }

  const showSkip = step === "conclude" || step === "reveal";

  return (
    <div className="min-h-screen bg-[#FAFAF9] flex flex-col">
      <Header onSkip={showSkip ? handleBackToResults : undefined} />
      {step === "conclude" && (
        <ConcludeScreen onStart={() => { playWhoosh(); setStep("reveal"); }} />
      )}
      {step === "reveal" && (
        <RevealFlow round={featuredRound.round} vote={featuredRound.vote} onComplete={() => setStep("summary")} />
      )}
      {step === "summary" && (
        <SummaryScreen skipAnimation={summarySeen.current} onViewDetails={() => { summarySeen.current = true; setStep("details"); }} onBackToResults={handleBackToResults} />
      )}
      {step === "details" && (
        <OtherResultsScreen onBack={() => setStep("summary")} onBackToResults={handleBackToResults} />
      )}
    </div>
  );
}
