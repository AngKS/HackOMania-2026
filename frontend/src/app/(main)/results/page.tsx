"use client";

import { useState, useMemo } from "react";
import {
  ShieldCheck,
  ShieldX,
  Calendar,
  Lock,
  ChevronDown,
  Trophy,
} from "lucide-react";
import { useSettledRounds, useArticles, useSources, useUserVote } from "@/lib/queries";
import type { Round, Article } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { ResultDetailDialog } from "@/components/result-detail-dialog";

type FilterTab = "all" | "won" | "lost" | "no_vote";

// ── Skeleton primitives ─────────────────────────────────────────────────────

function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded bg-[#E7E5E4]/60", className)}
    />
  );
}

function StatsBannerSkeleton() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E7E5E4] rounded-xl overflow-hidden border border-[#E7E5E4]">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-white px-5 py-4 flex flex-col items-center gap-2">
          <Skeleton className="h-8 w-16 rounded-md" />
          <Skeleton className="h-3 w-24 rounded" />
        </div>
      ))}
    </div>
  );
}

function FilterPillsSkeleton() {
  return (
    <div className="flex items-center justify-between py-5">
      <div className="flex gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-24 rounded-full" />
        ))}
      </div>
      <Skeleton className="h-9 w-32 rounded-lg" />
    </div>
  );
}

function ResultCardSkeleton() {
  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden">
      <div className="flex items-start justify-between px-5 pt-5 pb-3 pl-6">
        <Skeleton className="h-6 w-20 rounded-full" />
        <div className="flex flex-col items-end gap-1.5">
          <Skeleton className="h-5 w-28 rounded" />
          <Skeleton className="h-3 w-16 rounded" />
        </div>
      </div>
      <div className="flex items-center gap-2 px-5 pl-6 pb-2">
        <Skeleton className="h-5 w-16 rounded" />
        <Skeleton className="h-5 w-16 rounded" />
        <div className="ml-auto"><Skeleton className="h-3 w-28 rounded" /></div>
      </div>
      <div className="px-5 pl-6 pb-3 space-y-1.5">
        <Skeleton className="h-4 w-full rounded" />
        <Skeleton className="h-4 w-3/4 rounded" />
      </div>
      <div className="mx-5 ml-6 mb-3"><Skeleton className="h-1.5 w-full rounded-full" /></div>
      <div className="mx-5 ml-6 mb-4"><Skeleton className="h-10 w-full rounded-xl" /></div>
      <div className="border-t border-[#E7E5E4]/60 px-5 pl-6 py-3 flex items-center justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-2.5 w-10 rounded" />
          <Skeleton className="h-4 w-20 rounded" />
        </div>
        <div className="space-y-1.5 flex flex-col items-end">
          <Skeleton className="h-2.5 w-10 rounded" />
          <Skeleton className="h-4 w-24 rounded" />
        </div>
      </div>
    </div>
  );
}

function RoundPanelSkeleton() {
  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden">
      <div className="flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-48 rounded" />
            <Skeleton className="h-3 w-32 rounded" />
          </div>
        </div>
        <div className="flex items-center gap-6">
          <Skeleton className="h-8 w-20 rounded" />
          <Skeleton className="h-8 w-20 rounded" />
          <Skeleton className="h-5 w-5 rounded" />
        </div>
      </div>
    </div>
  );
}

function ResultsListSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <RoundPanelSkeleton key={i} />
      ))}
    </div>
  );
}

function formatCredits(n: number): string {
  if (n >= 10_000) return `${(n / 1000).toFixed(1)}k`;
  return n.toLocaleString();
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ── Individual result card ───────────────────────────────────────────────────

function ResultCard({
  round,
  article,
  source,
  filter,
  onClick,
}: {
  round: Round;
  article: Article;
  source: any;
  filter: FilterTab;
  onClick: () => void;
}) {
  const { data: vote, isLoading } = useUserVote(round.round_id);

  // Filter logic
  if (!isLoading) {
    if (filter === "won" && vote?.is_correct !== true) return null;
    if (filter === "lost" && (vote?.is_correct !== false || !vote)) return null;
    if (filter === "no_vote" && vote) return null;
  }

  const isWin = vote?.is_correct === true;
  const payout = vote?.payout_received ?? 0;
  const net = vote ? (isWin ? payout - vote.credits_staked : -vote.credits_staked) : 0;
  const returnMultiple = vote && isWin && vote.credits_staked > 0
    ? (payout / vote.credits_staked).toFixed(1)
    : null;

  const credibilityPct = source?.community_credibility_pct;

  const isCredibleResult = round.result === "credible";
  const totalPool = round.total_credits_staked;
  const credibleRatio = totalPool > 0 ? round.credible_credits / totalPool : 0.5;
  const notCredibleRatio = 1 - credibleRatio;

  const winColor = isCredibleResult ? "13, 148, 136" : "194, 114, 74";
  const loseColor = isCredibleResult ? "194, 114, 74" : "13, 148, 136";
  const winRatio = isCredibleResult ? credibleRatio : notCredibleRatio;

  const gradientStyle = {
    background: `linear-gradient(135deg, rgba(${winColor}, 0.08) 0%, rgba(${winColor}, 0.04) ${Math.round(winRatio * 70)}%, rgba(${loseColor}, 0.02) ${Math.round(winRatio * 70 + 20)}%, rgba(255,255,255,1) 100%)`,
  };

  const accentColor = isCredibleResult ? "bg-[#0D9488]" : "bg-[#C2724A]";

  if (isLoading) {
    return <ResultCardSkeleton />;
  }

  return (
    <div
      onClick={onClick}
      className={cn(
        "relative rounded-2xl border shadow-[0_1px_4px_rgba(41,37,36,0.04)] overflow-hidden cursor-pointer transition-shadow hover:shadow-[0_4px_16px_rgba(41,37,36,0.1)]",
        isCredibleResult ? "border-[#0D9488]/20" : "border-[#C2724A]/20"
      )}
      style={gradientStyle}
    >
      {/* Left accent bar */}
      <div className={cn("absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl", accentColor)} />

      {/* Top row: outcome badge + payout */}
      <div className="flex items-start justify-between px-5 pt-5 pb-3 pl-6">
        {vote ? (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide",
              isWin
                ? "bg-[#0D9488]/10 text-[#0D9488]"
                : "bg-[#C2724A]/10 text-[#C2724A]"
            )}
          >
            <span
              className={cn(
                "w-1.5 h-1.5 rounded-full",
                isWin ? "bg-[#0D9488]" : "bg-[#C2724A]"
              )}
            />
            {isWin ? "You Won" : "You Lost"}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5F5F4] text-[11px] font-bold uppercase tracking-wide text-[#A8A29E]">
            No Vote
          </span>
        )}

        {vote && (
          <div className="text-right">
            <p
              className={cn(
                "font-credit text-lg font-bold",
                isWin ? "text-[#0D9488]" : "text-[#C2724A]"
              )}
            >
              {net >= 0 ? "+" : ""}
              {formatCredits(Math.abs(net))} credits
            </p>
            <p className="font-credit text-[11px] text-[#A8A29E]">
              {isWin && returnMultiple
                ? `${returnMultiple}x return`
                : "staked on wrong side"}
            </p>
          </div>
        )}
      </div>

      {/* Topic + round info */}
      <div className="flex items-center gap-2 px-5 pl-6 pb-2">
        <span className="px-2 py-0.5 rounded bg-white/60 border border-[#E7E5E4] text-[10px] font-bold uppercase tracking-wider text-[#78716C]">
          {article.topic}
        </span>
        <span className="px-2 py-0.5 rounded bg-white/60 border border-[#E7E5E4] text-[10px] font-bold uppercase tracking-wider text-[#78716C]">
          Resolved
        </span>
        <span className="ml-auto text-[11px] text-[#A8A29E]">
          Window #{round.round_id.slice(0, 5)} &middot; {formatDate(round.closes_at)}
        </span>
      </div>

      {/* Headline */}
      <div className="px-5 pl-6 pb-3">
        <h3 className="text-[15px] font-bold text-[#292524] leading-snug">
          {article.headline}
        </h3>
      </div>

      {/* Vote split mini-bar */}
      <div className="mx-5 ml-6 mb-3 flex rounded-full overflow-hidden h-1.5">
        <div
          className="bg-[#0D9488] transition-all"
          style={{ width: `${Math.round(credibleRatio * 100)}%` }}
        />
        <div
          className="bg-[#C2724A] transition-all flex-1"
        />
      </div>

      {/* Source revealed */}
      {source && (
        <div className="mx-5 ml-6 mb-4 flex items-center justify-between rounded-xl bg-white/60 border border-[#E7E5E4] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#0D9488]" />
            <span className="text-xs text-[#78716C]">
              Source revealed: <span className="font-semibold text-[#292524]">{source.name}</span>
            </span>
          </div>
          {credibilityPct != null && (
            <span className="font-credit text-xs font-bold text-[#0D9488]">
              {Math.round(credibilityPct)}% credibility
            </span>
          )}
        </div>
      )}

      {/* Verdict + stake footer */}
      {vote ? (
        <div className="flex items-center justify-between border-t border-[#E7E5E4]/60 px-5 pl-6 py-3">
          <div>
            <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E] uppercase mb-1">
              Verdict
            </p>
            <div className="flex items-center gap-1.5">
              {vote.vote_choice === "credible" ? (
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
              ) : (
                <ShieldX className="w-3.5 h-3.5 text-[#C2724A]" />
              )}
              <span
                className={cn(
                  "text-sm font-semibold",
                  vote.vote_choice === "credible"
                    ? "text-[#0D9488]"
                    : "text-[#C2724A]"
                )}
              >
                {vote.vote_choice === "credible" ? "Credible" : "Not Credible"}
              </span>
            </div>
          </div>
          <div className="text-right">
            <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E] uppercase mb-1">
              Your Stake
            </p>
            <span className="text-sm font-semibold text-[#292524]">
              {formatCredits(vote.credits_staked)} &rarr;{" "}
              {round.result === "credible" ? "Credible" : "Not Credible"}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between border-t border-[#E7E5E4]/60 px-5 pl-6 py-3">
          <div>
            <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E] uppercase mb-1">
              Result
            </p>
            <div className="flex items-center gap-1.5">
              {isCredibleResult ? (
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
              ) : (
                <ShieldX className="w-3.5 h-3.5 text-[#C2724A]" />
              )}
              <span
                className={cn(
                  "text-sm font-semibold",
                  isCredibleResult ? "text-[#0D9488]" : "text-[#C2724A]"
                )}
              >
                {isCredibleResult ? "Credible" : "Not Credible"}
              </span>
            </div>
          </div>
          <div className="text-right">
            <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E] uppercase mb-1">
              Pool
            </p>
            <span className="text-sm font-semibold text-[#292524]">
              {formatCredits(totalPool)} credits
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Staking round expansion panel ────────────────────────────────────────────

interface RoundGroup {
  key: string;
  closesAt: string;
  rounds: Round[];
  totalStaked: number;
  articleCount: number;
  credibleCount: number;
}

function RoundPanel({
  group,
  articleMap,
  sourceMap,
  filter,
  onSelectRound,
}: {
  group: RoundGroup;
  articleMap: Map<string, Article>;
  sourceMap: Map<string, any>;
  filter: FilterTab;
  onSelectRound: (round: Round) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const crediblePct = group.articleCount > 0
    ? Math.round((group.credibleCount / group.articleCount) * 100)
    : 0;

  // Sort articles by total_credits_staked descending
  const sortedRounds = useMemo(
    () =>
      [...group.rounds].sort((a, b) => {
        const votesA = Number((a as Round & { total_votes?: number }).total_votes ?? 0);
        const votesB = Number((b as Round & { total_votes?: number }).total_votes ?? 0);
        if (votesA !== votesB) return votesB - votesA;
        return b.total_credits_staked - a.total_credits_staked;
      }),
    [group.rounds]
  );

  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden shadow-[0_1px_4px_rgba(41,37,36,0.04)]">
      {/* Panel header — always visible */}
      <button
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center gap-4 px-6 py-4 text-left hover:bg-[#FAFAF9]/60 transition-colors"
      >
        {/* Round icon */}
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#C2724A]/10 to-[#B8935A]/10 border border-[#C2724A]/10">
          <Trophy className="h-5 w-5 text-[#C2724A]" />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#292524] truncate">
              Staking Window
            </h3>
            <span className="shrink-0 px-2 py-0.5 rounded-md bg-[#F5F5F4] border border-[#E7E5E4] font-credit text-[10px] font-semibold text-[#78716C]">
              {group.articleCount} {group.articleCount === 1 ? "article" : "articles"}
            </span>
          </div>
          <p className="text-[11px] text-[#A8A29E] mt-0.5">
            Closed {formatDateTime(group.closesAt)}
          </p>
        </div>

        {/* Summary stats */}
        <div className="hidden sm:flex items-center gap-5 shrink-0">
          <div className="text-center">
            <p className="font-credit text-sm font-bold text-[#292524]">
              {formatCredits(group.totalStaked)}
            </p>
            <p className="font-credit text-[9px] text-[#A8A29E] uppercase tracking-wide">
              Staked
            </p>
          </div>
          <div className="h-6 w-px bg-[#E7E5E4]" />
          <div className="text-center">
            <p className="font-credit text-sm font-bold text-[#0D9488]">
              {crediblePct}%
            </p>
            <p className="font-credit text-[9px] text-[#A8A29E] uppercase tracking-wide">
              Credible
            </p>
          </div>
        </div>

        {/* Chevron */}
        <ChevronDown
          className={cn(
            "h-5 w-5 shrink-0 text-[#A8A29E] transition-transform duration-200",
            expanded && "rotate-180"
          )}
        />
      </button>

      {/* Expanded content — article cards */}
      {expanded && (
        <div className="border-t border-[#E7E5E4] bg-[#FAFAF9]/40 px-5 py-5 space-y-4">
          {sortedRounds.map((round) => {
            const article = articleMap.get(round.article_id);
            if (!article) return null;
            const source = sourceMap.get(article.source_id) ?? null;
            return (
              <ResultCard
                key={round.round_id}
                round={round}
                article={article}
                source={source}
                filter={filter}
                onClick={() => onSelectRound(round)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Stats banner ─────────────────────────────────────────────────────────────

function StatsBanner({ rounds }: { rounds: Round[] }) {
  const totalResolved = rounds.length;
  const credibleWins = rounds.filter((r) => r.result === "credible").length;
  const crediblePct =
    totalResolved > 0 ? Math.round((credibleWins / totalResolved) * 100) : 0;

  const totalPool = rounds.reduce((s, r) => s + r.total_credits_staked, 0);
  const avgPayout =
    totalResolved > 0
      ? (
          rounds.reduce((s, r) => {
            const winSide =
              r.result === "credible"
                ? r.credible_credits
                : r.not_credible_credits;
            return s + (winSide > 0 ? r.total_credits_staked / winSide : 1);
          }, 0) / totalResolved
        ).toFixed(1)
      : "—";

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E7E5E4] rounded-xl overflow-hidden border border-[#E7E5E4]">
      <div className="bg-white px-5 py-4 text-center">
        <p className="font-credit text-2xl lg:text-3xl font-bold text-[#292524]">
          {totalResolved.toLocaleString()}
        </p>
        <p className="text-[11px] text-[#A8A29E] mt-0.5">Windows Resolved</p>
      </div>
      <div className="bg-white px-5 py-4 text-center">
        <p className="font-credit text-2xl lg:text-3xl font-bold text-[#0D9488]">
          {crediblePct}%
        </p>
        <p className="text-[11px] text-[#A8A29E] mt-0.5">
          Avg. Credibility Rate
        </p>
      </div>
      <div className="bg-white px-5 py-4 text-center">
        <p className="font-credit text-2xl lg:text-3xl font-bold text-[#78716C]">
          {avgPayout}x
        </p>
        <p className="text-[11px] text-[#A8A29E] mt-0.5">
          Avg. Winning Payout
        </p>
      </div>
      <div className="bg-white px-5 py-4 text-center">
        <p className="font-credit text-2xl lg:text-3xl font-bold text-[#C2724A]">
          —
        </p>
        <p className="text-[11px] text-[#A8A29E] mt-0.5">Your Win Rate</p>
      </div>
    </div>
  );
}

// ── Main Results Page ────────────────────────────────────────────────────────

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: "all", label: "All Results" },
  { key: "won", label: "I Was Right" },
  { key: "lost", label: "I Was Wrong" },
  { key: "no_vote", label: "Didn't Vote" },
];

export default function ResultsPage() {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [selectedRound, setSelectedRound] = useState<Round | null>(null);
  const { data: settledRounds = [], isLoading: loadingRounds } = useSettledRounds();
  const { data: articles = [], isLoading: loadingArticles } = useArticles();
  const { data: sources = [], isLoading: loadingSources } = useSources();

  const isPageLoading = loadingRounds || loadingArticles || loadingSources;

  const articleMap = useMemo(
    () => new Map(articles.map((a) => [a.article_id, a])),
    [articles]
  );
  const sourceMap = useMemo(
    () => new Map(sources.map((s: any) => [s.source_id, s])),
    [sources]
  );

  // Group rounds by closes_at (same close time = same staking window batch)
  const roundGroups = useMemo(() => {
    const groups = new Map<string, Round[]>();
    for (const round of settledRounds) {
      // Normalize to minute precision to group batch-created rounds
      const d = new Date(round.closes_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
      const existing = groups.get(key);
      if (existing) {
        existing.push(round);
      } else {
        groups.set(key, [round]);
      }
    }

    const result: RoundGroup[] = [];
    for (const [key, rounds] of groups) {
      const totalStaked = rounds.reduce((s, r) => s + r.total_credits_staked, 0);
      const credibleCount = rounds.filter((r) => r.result === "credible").length;
      result.push({
        key,
        closesAt: rounds[0].closes_at,
        rounds,
        totalStaked,
        articleCount: rounds.length,
        credibleCount,
      });
    }

    // Sort groups newest first
    result.sort((a, b) => new Date(b.closesAt).getTime() - new Date(a.closesAt).getTime());
    return result;
  }, [settledRounds]);

  const selectedArticle = selectedRound
    ? articleMap.get(selectedRound.article_id) ?? null
    : null;
  const selectedSource = selectedArticle
    ? sourceMap.get(selectedArticle.source_id) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Stats banner */}
      <div className="mx-auto max-w-4xl px-6 pt-6 lg:px-10">
        {isPageLoading ? (
          <StatsBannerSkeleton />
        ) : (
          <StatsBanner rounds={settledRounds} />
        )}
      </div>

      {/* Filter pills + date selector */}
      <div className="mx-auto max-w-4xl px-6 lg:px-10">
        {isPageLoading ? (
          <FilterPillsSkeleton />
        ) : (
          <div className="flex items-center justify-between py-5">
            <div className="flex gap-2">
              {FILTER_TABS.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={cn(
                    "px-4 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap",
                    filter === key
                      ? "bg-[#292524] text-white font-semibold"
                      : "bg-white text-[#78716C] border border-[#E7E5E4] hover:bg-[#F5F5F4]"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <button className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-white text-xs font-medium text-[#292524] hover:bg-[#FAFAF9] transition-colors">
              <Calendar className="h-3.5 w-3.5 text-[#78716C]" />
              Last 30 days
            </button>
          </div>
        )}
      </div>

      {/* Round expansion panels — single column */}
      <div className="mx-auto max-w-4xl px-6 pb-24 lg:px-10">
        {isPageLoading ? (
          <ResultsListSkeleton />
        ) : roundGroups.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-sm font-medium text-[#78716C]">
              No settled rounds yet
            </p>
            <p className="text-xs text-[#A8A29E] mt-1">
              Results will appear here once rounds are settled
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {roundGroups.map((group) => (
              <RoundPanel
                key={group.key}
                group={group}
                articleMap={articleMap}
                sourceMap={sourceMap}
                filter={filter}
                onSelectRound={setSelectedRound}
              />
            ))}
          </div>
        )}
      </div>

      {/* Detail dialog */}
      {selectedRound && selectedArticle && (
        <ResultDetailDialog
          open={!!selectedRound}
          onOpenChange={(open) => {
            if (!open) setSelectedRound(null);
          }}
          round={selectedRound}
          article={selectedArticle}
          source={selectedSource}
        />
      )}
    </div>
  );
}
