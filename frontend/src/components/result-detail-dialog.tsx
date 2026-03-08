"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";

const LiveOddsChart = dynamic(
  () => import("@/components/charts/live-odds-chart").then((m) => m.LiveOddsChart),
  { ssr: false }
);
import {
  ShieldCheck,
  ShieldX,
  TrendingUp,
  TrendingDown,
  MessageSquare,
  Coins,
  Clock,
  ArrowUpRight,
  ThumbsUp,
  Brain,
  Sparkles,
  Lightbulb,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useCommentsForArticle, useRoundInsight, useRoundVotesDetailed } from "@/lib/queries";
import type {
  Round,
  Article,
  Comment,
  OddsDataPoint,
  RoundInsight,
  RoundVoteDetail,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

type SourceSummary = {
  name: string;
  community_credibility_pct?: number | null;
} | null;

// ── Skeleton primitive ───────────────────────────────────────────────

function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("animate-pulse rounded bg-[#E7E5E4]/60", className)} />
  );
}

function ActorBadge({
  isBot,
  compact = false,
}: {
  isBot: boolean;
  compact?: boolean;
}) {
  if (!isBot) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-sky-500/10 font-semibold uppercase tracking-wider text-sky-600",
        compact ? "px-1.5 py-0.5 text-[8px]" : "px-2 py-0.5 text-[9px]"
      )}
    >
      Bot
    </span>
  );
}

// ── Section skeletons ────────────────────────────────────────────────

function MarketMomentumSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <Skeleton className="h-4 w-4 rounded" />
        <Skeleton className="h-4 w-32 rounded" />
      </div>
      {/* Split bar */}
      <div className="space-y-2">
        <div className="flex justify-between">
          <Skeleton className="h-3 w-20 rounded" />
          <Skeleton className="h-3 w-28 rounded" />
        </div>
        <Skeleton className="h-3 w-full rounded-full" />
        <div className="flex justify-between">
          <Skeleton className="h-2.5 w-16 rounded" />
          <Skeleton className="h-2.5 w-16 rounded" />
        </div>
      </div>
      {/* Timeline */}
      <div className="space-y-1.5">
        <Skeleton className="h-2.5 w-24 rounded" />
        <div className="flex items-end gap-1 h-10">
          {[60, 80, 45, 90, 70, 55, 85, 50].map((h, i) => (
            <div key={i} className="flex-1" style={{ height: `${h}%` }}>
              <Skeleton className="h-full w-full rounded-sm" />
            </div>
          ))}
        </div>
      </div>
      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] px-3 py-2.5 flex flex-col items-center gap-1.5">
            <Skeleton className="h-4 w-10 rounded" />
            <Skeleton className="h-2.5 w-14 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

function PoolBreakdownSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <Skeleton className="h-4 w-4 rounded" />
        <Skeleton className="h-4 w-28 rounded" />
      </div>
      {/* Dark card */}
      <div className="rounded-xl bg-[#292524] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-3 w-16 rounded bg-white/10 animate-pulse" />
          <div className="h-5 w-28 rounded bg-white/10 animate-pulse" />
        </div>
        <div className="h-px bg-white/10" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-lg bg-white/5 px-3 py-2 space-y-2">
              <div className="h-3 w-16 rounded bg-white/10 animate-pulse" />
              <div className="h-4 w-12 rounded bg-white/10 animate-pulse" />
              <div className="h-2.5 w-14 rounded bg-white/10 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
      {/* Top stakers */}
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 2 }).map((_, col) => (
          <div key={col} className="space-y-2">
            <Skeleton className="h-3 w-20 rounded" />
            {Array.from({ length: 3 }).map((_, row) => (
              <Skeleton key={row} className="h-8 w-full rounded-lg" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function KeyDiscussionsSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-28 rounded" />
        </div>
        <Skeleton className="h-3 w-16 rounded" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] px-3.5 py-2.5 space-y-2"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-20 rounded" />
              <Skeleton className="h-2.5 w-12 rounded" />
            </div>
            <Skeleton className="h-3 w-full rounded" />
            <Skeleton className="h-3 w-4/5 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

function AIInsightSkeleton() {
  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-gradient-to-br from-[#F5F5F4] to-white p-4">
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-4 w-28 rounded" />
      </div>
      <div className="mt-3 space-y-2">
        <Skeleton className="h-4 w-full rounded" />
        <Skeleton className="h-4 w-4/5 rounded" />
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-xl" />
        ))}
      </div>
      <div className="mt-4 space-y-2">
        <Skeleton className="h-3 w-40 rounded" />
        <Skeleton className="h-3 w-full rounded" />
        <Skeleton className="h-3 w-5/6 rounded" />
      </div>
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────

function formatCredits(n: number): string {
  if (n >= 10_000) return `${(n / 1000).toFixed(1)}k`;
  return n.toLocaleString();
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function getSideLabel(choice: Round["result"] | RoundInsight["majority_side"]) {
  if (choice === "credible") return "credible";
  if (choice === "not_credible") return "not credible";
  return "split";
}

// ── Build chart data from historical votes ──────────────────────────

function buildOddsFromVotes(votes: RoundVoteDetail[]): OddsDataPoint[] {
  if (votes.length === 0) return [];

  // Sort by voted_at ascending
  const sorted = [...votes].sort(
    (a, b) => new Date(a.voted_at).getTime() - new Date(b.voted_at).getTime()
  );

  let credible = 0;
  let notCredible = 0;
  const points: OddsDataPoint[] = [];

  for (const v of sorted) {
    if (v.vote_choice === "credible") credible += v.credits_staked;
    else notCredible += v.credits_staked;

    const total = credible + notCredible;
    points.push({
      timestamp: new Date(v.voted_at).getTime(),
      timeLabel: new Date(v.voted_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      credible_credits: credible,
      not_credible_credits: notCredible,
      credible_pct: total > 0 ? Math.round((credible / total) * 100) : 50,
      not_credible_pct: total > 0 ? Math.round((notCredible / total) * 100) : 50,
    });
  }

  return points;
}

// ── Market Momentum Section ──────────────────────────────────────────

function MarketMomentum({
  round,
  votes,
}: {
  round: Round;
  votes: RoundVoteDetail[];
}) {
  const totalPool = round.total_credits_staked;
  const crediblePct =
    totalPool > 0 ? Math.round((round.credible_credits / totalPool) * 100) : 50;
  const notCrediblePct = 100 - crediblePct;
  const isCredibleResult = round.result === "credible";

  // Calculate momentum: compare first half vs second half of votes
  const momentum = useMemo(() => {
    if (votes.length < 4) return { direction: "neutral" as const, shift: 0 };
    const mid = Math.floor(votes.length / 2);
    const firstHalf = votes.slice(0, mid);
    const secondHalf = votes.slice(mid);

    const firstCredible = firstHalf.filter(
      (v) => v.vote_choice === "credible"
    ).length;
    const secondCredible = secondHalf.filter(
      (v) => v.vote_choice === "credible"
    ).length;

    const firstPct = firstHalf.length > 0 ? firstCredible / firstHalf.length : 0.5;
    const secondPct = secondHalf.length > 0 ? secondCredible / secondHalf.length : 0.5;
    const shift = Math.round((secondPct - firstPct) * 100);

    return {
      direction: shift > 5 ? ("credible" as const) : shift < -5 ? ("not_credible" as const) : ("neutral" as const),
      shift: Math.abs(shift),
    };
  }, [votes]);

  // Vote timeline buckets (for mini sparkline)
  const timelineBuckets = useMemo(() => {
    if (votes.length === 0) return [];
    const bucketCount = Math.min(votes.length, 8);
    const bucketSize = Math.ceil(votes.length / bucketCount);
    const buckets: { credible: number; notCredible: number }[] = [];
    for (let i = 0; i < votes.length; i += bucketSize) {
      const chunk = votes.slice(i, i + bucketSize);
      buckets.push({
        credible: chunk.filter((v) => v.vote_choice === "credible").reduce((s, v) => s + v.credits_staked, 0),
        notCredible: chunk.filter((v) => v.vote_choice === "not_credible").reduce((s, v) => s + v.credits_staked, 0),
      });
    }
    return buckets;
  }, [votes]);

  const maxBucket = Math.max(
    ...timelineBuckets.map((b) => b.credible + b.notCredible),
    1
  );

  // Winning side payout multiplier
  const winningSideCredits = isCredibleResult
    ? round.credible_credits
    : round.not_credible_credits;
  const payoutMultiplier =
    winningSideCredits > 0
      ? (totalPool / winningSideCredits).toFixed(2)
      : "N/A";

  // Build cumulative odds chart from vote history
  const oddsData = useMemo(() => buildOddsFromVotes(votes), [votes]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <TrendingUp className="h-4 w-4 text-[#78716C]" />
        <h3 className="text-sm font-bold text-[#292524]">Market Momentum</h3>
      </div>

      {/* Cumulative staking chart */}
      {oddsData.length >= 2 && <LiveOddsChart data={oddsData} live={false} />}

      {/* Main split bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-[11px] font-semibold">
          <span className="text-[#0D9488]">
            Credible {crediblePct}%
          </span>
          <span className="text-[#C2724A]">
            {notCrediblePct}% Not Credible
          </span>
        </div>
        <div className="flex rounded-full overflow-hidden h-3 bg-[#F5F5F4]">
          <div
            className="bg-[#0D9488] transition-all rounded-l-full"
            style={{ width: `${crediblePct}%` }}
          />
          <div className="bg-[#C2724A] transition-all flex-1 rounded-r-full" />
        </div>
        <div className="flex justify-between text-[10px] text-[#A8A29E] font-mono">
          <span>{formatCredits(round.credible_credits)} credits</span>
          <span>{formatCredits(round.not_credible_credits)} credits</span>
        </div>
      </div>

      {/* Mini staking timeline */}
      {timelineBuckets.length > 1 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold text-[#A8A29E] uppercase tracking-wider">
            Staking Timeline
          </p>
          <div className="flex items-end gap-1 h-10">
            {timelineBuckets.map((b, i) => {
              const total = b.credible + b.notCredible;
              const h = Math.max((total / maxBucket) * 100, 8);
              const credPct = total > 0 ? (b.credible / total) * 100 : 50;
              return (
                <div
                  key={i}
                  className="flex-1 rounded-sm overflow-hidden"
                  style={{ height: `${h}%` }}
                >
                  <div
                    className="bg-[#0D9488]"
                    style={{ height: `${credPct}%` }}
                  />
                  <div className="bg-[#C2724A] flex-1" style={{ height: `${100 - credPct}%` }} />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[9px] text-[#A8A29E]">
            <span>Start</span>
            <span>End</span>
          </div>
        </div>
      )}

      {/* Momentum + stats row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] px-3 py-2.5 text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            {momentum.direction === "credible" ? (
              <TrendingUp className="h-3 w-3 text-[#0D9488]" />
            ) : momentum.direction === "not_credible" ? (
              <TrendingDown className="h-3 w-3 text-[#C2724A]" />
            ) : (
              <TrendingUp className="h-3 w-3 text-[#A8A29E]" />
            )}
            <span
              className={cn(
                "text-[10px] font-bold",
                momentum.direction === "credible"
                  ? "text-[#0D9488]"
                  : momentum.direction === "not_credible"
                  ? "text-[#C2724A]"
                  : "text-[#A8A29E]"
              )}
            >
              {momentum.direction === "neutral"
                ? "Steady"
                : `+${momentum.shift}%`}
            </span>
          </div>
          <p className="text-[9px] text-[#A8A29E]">Momentum</p>
        </div>

        <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] px-3 py-2.5 text-center">
          <p className="font-credit text-sm font-bold text-[#292524]">
            {votes.length}
          </p>
          <p className="text-[9px] text-[#A8A29E]">Total Votes</p>
        </div>

        <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] px-3 py-2.5 text-center">
          <p className="font-credit text-sm font-bold text-[#B8935A]">
            {payoutMultiplier}x
          </p>
          <p className="text-[9px] text-[#A8A29E]">Payout</p>
        </div>
      </div>
    </div>
  );
}

// ── Pool Breakdown Section ───────────────────────────────────────────

function PoolBreakdown({
  round,
  votes,
}: {
  round: Round;
  votes: RoundVoteDetail[];
}) {
  const isCredibleResult = round.result === "credible";
  const totalPool = round.total_credits_staked;

  const winningVotes = votes.filter(
    (v) => v.vote_choice === round.result
  );
  const losingVotes = votes.filter(
    (v) => v.vote_choice !== round.result
  );

  // Top stakers in winning pool
  const topWinners = [...winningVotes]
    .sort((a, b) => b.credits_staked - a.credits_staked)
    .slice(0, 5);

  // Top stakers in losing pool
  const topLosers = [...losingVotes]
    .sort((a, b) => b.credits_staked - a.credits_staked)
    .slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <Coins className="h-4 w-4 text-[#78716C]" />
        <h3 className="text-sm font-bold text-[#292524]">Pool Breakdown</h3>
      </div>

      {/* Total pool summary */}
      <div className="rounded-xl bg-[#292524] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-white/50">Total Pool</span>
          <span className="font-credit text-lg font-bold text-white">
            {formatCredits(totalPool)} credits
          </span>
        </div>
        <div className="h-px bg-white/10" />
        <div className="grid grid-cols-2 gap-3">
          <div
            className={cn(
              "rounded-lg px-3 py-2",
              isCredibleResult
                ? "bg-[#0D9488]/20 ring-1 ring-[#0D9488]/30"
                : "bg-white/5"
            )}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <ShieldCheck className="h-3 w-3 text-[#0D9488]" />
              <span className="text-[10px] font-bold text-[#0D9488]">
                Credible
                {isCredibleResult && (
                  <span className="ml-1 text-[8px] bg-[#0D9488] text-white px-1 py-0.5 rounded">
                    WON
                  </span>
                )}
              </span>
            </div>
            <p className="font-credit text-sm font-bold text-white">
              {formatCredits(round.credible_credits)}
            </p>
            <p className="text-[10px] text-white/40">
              {winningVotes.length === (isCredibleResult ? winningVotes.length : losingVotes.length)
                ? ""
                : ""}
              {isCredibleResult ? winningVotes.length : losingVotes.length} voter
              {(isCredibleResult ? winningVotes.length : losingVotes.length) !== 1 ? "s" : ""}
            </p>
          </div>
          <div
            className={cn(
              "rounded-lg px-3 py-2",
              !isCredibleResult
                ? "bg-[#C2724A]/20 ring-1 ring-[#C2724A]/30"
                : "bg-white/5"
            )}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <ShieldX className="h-3 w-3 text-[#C2724A]" />
              <span className="text-[10px] font-bold text-[#C2724A]">
                Not Credible
                {!isCredibleResult && (
                  <span className="ml-1 text-[8px] bg-[#C2724A] text-white px-1 py-0.5 rounded">
                    WON
                  </span>
                )}
              </span>
            </div>
            <p className="font-credit text-sm font-bold text-white">
              {formatCredits(round.not_credible_credits)}
            </p>
            <p className="text-[10px] text-white/40">
              {!isCredibleResult ? winningVotes.length : losingVotes.length} voter
              {(!isCredibleResult ? winningVotes.length : losingVotes.length) !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
      </div>

      {/* Top stakers */}
      <div className="grid grid-cols-2 gap-3">
        {/* Winning pool */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold text-[#0D9488] uppercase tracking-wider flex items-center gap-1">
            <ArrowUpRight className="h-3 w-3" />
            Winning Pool
          </p>
          {topWinners.length === 0 ? (
            <p className="text-[11px] text-[#A8A29E]">No voters</p>
          ) : (
            <div className="space-y-1">
              {topWinners.map((v, i) => (
                <div
                  key={v.vote_id}
                  className="flex items-center justify-between rounded-lg bg-[#0D9488]/5 border border-[#0D9488]/10 px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-bold text-[#0D9488] w-3">
                      #{i + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-[#292524] truncate max-w-[80px]">
                        {v.username || "Anon"}
                      </span>
                      <ActorBadge isBot={v.is_bot} compact />
                    </div>
                  </div>
                  <span className="font-credit text-[11px] font-bold text-[#0D9488]">
                    {formatCredits(v.credits_staked)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Losing pool */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold text-[#C2724A] uppercase tracking-wider flex items-center gap-1">
            <TrendingDown className="h-3 w-3" />
            Losing Pool
          </p>
          {topLosers.length === 0 ? (
            <p className="text-[11px] text-[#A8A29E]">No voters</p>
          ) : (
            <div className="space-y-1">
              {topLosers.map((v, i) => (
                <div
                  key={v.vote_id}
                  className="flex items-center justify-between rounded-lg bg-[#C2724A]/5 border border-[#C2724A]/10 px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-bold text-[#C2724A] w-3">
                      #{i + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-[#292524] truncate max-w-[80px]">
                        {v.username || "Anon"}
                      </span>
                      <ActorBadge isBot={v.is_bot} compact />
                    </div>
                  </div>
                  <span className="font-credit text-[11px] font-bold text-[#C2724A]">
                    {formatCredits(v.credits_staked)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Key Discussions Section ──────────────────────────────────────────

function KeyDiscussions({ comments }: { comments: Comment[] }) {
  // Show top comments by upvotes, then most recent
  const sorted = useMemo(() => {
    return [...comments]
      .sort((a, b) => b.upvotes - a.upvotes || new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 6);
  }, [comments]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#78716C]" />
          <h3 className="text-sm font-bold text-[#292524]">Key Discussions</h3>
        </div>
        <span className="text-[10px] font-mono text-[#A8A29E]">
          {comments.length} comment{comments.length !== 1 ? "s" : ""}
        </span>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] px-4 py-6 text-center">
          <MessageSquare className="h-5 w-5 text-[#E7E5E4] mx-auto mb-2" />
          <p className="text-[11px] text-[#A8A29E]">No comments on this article</p>
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((c) => (
            <div
              key={c.comment_id}
              className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] px-3.5 py-2.5"
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#292524]">
                    {c.username || "Anonymous"}
                  </span>
                  <ActorBadge isBot={c.is_bot} compact />
                </div>
                <span className="text-[9px] text-[#A8A29E]">
                  {timeAgo(c.created_at)}
                </span>
              </div>
              <p className="text-[12px] text-[#57534E] leading-relaxed line-clamp-3">
                {c.content}
              </p>
              {c.upvotes > 0 && (
                <div className="flex items-center gap-1 mt-1.5">
                  <ThumbsUp className="h-2.5 w-2.5 text-[#A8A29E]" />
                  <span className="text-[9px] font-medium text-[#A8A29E]">
                    {c.upvotes}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AIInsightSection({
  insight,
  round,
}: {
  insight: RoundInsight;
  round: Round;
}) {
  const majorityLabel = getSideLabel(insight.majority_side);
  const outcomeLabel = getSideLabel(round.result);
  const majorityMatchesOutcome =
    insight.majority_side != null && round.result != null && insight.majority_side === round.result;

  if (insight.status !== "ready") {
    return (
      <div className="rounded-2xl border border-dashed border-[#D6D3D1] bg-[#FAFAF9] p-4">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="border-[#C2724A]/30 bg-[#C2724A]/5 text-[#9A5C39]">
            AI-powered
          </Badge>
          <span className="text-xs font-medium text-[#78716C]">Educational insight unavailable</span>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-[#57534E]">
          This round settled normally, but the educational summary could not be generated. Review the vote split,
          top comments, and source context below to see why the market may have leaned the way it did.
        </p>
        <p className="mt-3 text-[11px] text-[#A8A29E]">
          AI summaries are generated from the article, back-sources, source metadata, vote totals, and comments inside TruthStake.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-gradient-to-br from-[#F5F5F4] via-white to-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="border-[#C2724A]/30 bg-[#C2724A]/5 text-[#9A5C39]">
          AI-powered
        </Badge>
        <div className="flex items-center gap-1 text-xs text-[#78716C]">
          <Brain className="h-3.5 w-3.5" />
          Educational summary
        </div>
      </div>

      <p className="mt-3 text-[14px] font-medium leading-relaxed text-[#292524]">
        {insight.snippet}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E7E5E4] bg-white/80 p-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#A8A29E]">Market Lean</p>
          <p className="mt-2 text-sm font-semibold capitalize text-[#292524]">{majorityLabel}</p>
        </div>
        <div className="rounded-xl border border-[#E7E5E4] bg-white/80 p-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#A8A29E]">Resolved As</p>
          <p className="mt-2 text-sm font-semibold capitalize text-[#292524]">{outcomeLabel}</p>
        </div>
        <div className="rounded-xl border border-[#E7E5E4] bg-white/80 p-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#A8A29E]">Majority Call</p>
          <p
            className={cn(
              "mt-2 text-sm font-semibold",
              majorityMatchesOutcome ? "text-[#0D9488]" : "text-[#C2724A]"
            )}
          >
            {insight.majority_side == null ? "Split market" : majorityMatchesOutcome ? "Matched result" : "Missed result"}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-[#E7E5E4] bg-white/80 p-3.5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#C2724A]" />
          <h3 className="text-sm font-bold text-[#292524]">Why the market leaned this way</h3>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-[#57534E]">
          {insight.majority_explanation}
        </p>
        <p className="mt-3 text-[12px] leading-relaxed text-[#78716C]">
          {insight.outcome_explanation}
        </p>
      </div>

      {insight.signal_cards.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {insight.signal_cards.map((card) => (
            <div key={card.label} className="rounded-xl border border-[#E7E5E4] bg-white/80 p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#A8A29E]">
                {card.label}
              </p>
              <p className="mt-2 text-[12px] font-medium leading-relaxed text-[#292524]">
                {card.observation}
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-[#78716C]">
                {card.takeaway}
              </p>
            </div>
          ))}
        </div>
      )}

      {insight.look_out_for.length > 0 && (
        <div className="mt-4 rounded-xl border border-[#E7E5E4] bg-white/80 p-3.5">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-[#0D9488]" />
            <h3 className="text-sm font-bold text-[#292524]">What to look out for</h3>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {insight.look_out_for.map((item) => (
              <div key={item} className="flex items-start gap-2">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-[#0D9488]" />
                <p className="text-[12px] leading-relaxed text-[#57534E]">{item}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-4 text-[11px] leading-relaxed text-[#A8A29E]">
        This AI-generated note is for education. It summarizes patterns from the article, back-sources, source history,
        vote distribution, and top comments within TruthStake, and it may contain inference rather than certainty.
      </p>
    </div>
  );
}

// ── Main Dialog ──────────────────────────────────────────────────────

export function ResultDetailDialog({
  open,
  onOpenChange,
  round,
  article,
  source,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  round: Round;
  article: Article;
  source: SourceSummary;
}) {
  const {
    data: votes = [],
    isLoading: loadingVotes,
    isError: votesUnavailable,
  } = useRoundVotesDetailed(
    open ? round.round_id : undefined
  );
  const { data: insight, isLoading: loadingInsight } = useRoundInsight(
    open ? round.round_id : undefined
  );
  const { data: comments = [], isLoading: loadingComments } = useCommentsForArticle(
    open ? article.article_id : undefined
  );

  const isCredibleResult = round.result === "credible";
  const credibilityPct = source?.community_credibility_pct;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto bg-white p-0 gap-0">
        {/* Header */}
        <div
          className={cn(
            "px-5 pt-5 pb-4 border-b border-[#E7E5E4]",
            isCredibleResult
              ? "bg-gradient-to-br from-[#0D9488]/5 to-transparent"
              : "bg-gradient-to-br from-[#C2724A]/5 to-transparent"
          )}
        >
          <DialogHeader>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-0.5 rounded bg-white border border-[#E7E5E4] text-[10px] font-bold uppercase tracking-wider text-[#78716C]">
                {article.topic}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                  isCredibleResult
                    ? "bg-[#0D9488]/10 text-[#0D9488]"
                    : "bg-[#C2724A]/10 text-[#C2724A]"
                )}
              >
                {isCredibleResult ? (
                  <ShieldCheck className="h-3 w-3" />
                ) : (
                  <ShieldX className="h-3 w-3" />
                )}
                {isCredibleResult ? "Credible" : "Not Credible"}
              </span>
              <span className="ml-auto text-[10px] text-[#A8A29E] font-mono">
                #{round.round_id.slice(0, 8)}
              </span>
            </div>
            <DialogTitle className="text-base font-bold text-[#292524] leading-snug">
              {article.headline}
            </DialogTitle>
          </DialogHeader>

          {/* Source + date bar */}
          <div className="flex items-center justify-between mt-3 text-[11px]">
            {source && (
              <span className="text-[#78716C]">
                Source:{" "}
                <span className="font-semibold text-[#292524]">
                  {source.name}
                </span>
                {credibilityPct != null && (
                  <span className="ml-1.5 font-credit font-bold text-[#0D9488]">
                    {Math.round(credibilityPct)}% credibility
                  </span>
                )}
              </span>
            )}
            <span className="text-[#A8A29E] flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatDate(round.closes_at)}
            </span>
          </div>
        </div>

        {/* Body sections */}
        <div className="px-5 py-4 space-y-6">
          {loadingInsight || !insight ? (
            <AIInsightSkeleton />
          ) : (
            <AIInsightSection insight={insight} round={round} />
          )}

          <Separator />

          {loadingVotes ? <MarketMomentumSkeleton /> : null}
          {!loadingVotes && !votesUnavailable ? (
            <MarketMomentum round={round} votes={votes} />
          ) : null}
          {votesUnavailable ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Vote history unavailable right now. Pool totals are still shown from the latest round snapshot.
            </div>
          ) : null}

          <Separator />

          {loadingVotes ? <PoolBreakdownSkeleton /> : null}
          {!loadingVotes && !votesUnavailable ? (
            <PoolBreakdown round={round} votes={votes} />
          ) : null}

          <Separator />

          {loadingComments ? (
            <KeyDiscussionsSkeleton />
          ) : (
            <KeyDiscussions comments={comments} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
