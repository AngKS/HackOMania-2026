"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Coins, ShieldCheck, ShieldX, Check, Globe } from "lucide-react";
import { useSettledRounds, useArticles, useSources } from "@/lib/queries";
import { getUserVote } from "@/lib/data/fake";
import type { Round, Article, Source } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { useUser } from "@/lib/user-context";
import SourceCredibilityMap from "@/components/shared/source-credibility-map";

type ViewTab = "recent" | "overall_sector";



function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function CommunityBar({
  crediblePct,
  result,
}: {
  crediblePct: number;
  result: string | null;
}) {
  const isCredible = result === "credible" || result === "mostly_credible";
  return (
    <div className="space-y-2">
      <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E]">
        COMMUNITY VOTE
      </p>
      <div className="flex rounded overflow-hidden bg-[#F1F1F1] h-7">
        {isCredible ? (
          <>
            <div
              className="flex items-center justify-center bg-[#C2724A] transition-all"
              style={{ width: `${crediblePct}%` }}
            >
              <span className="font-credit text-[11px] font-semibold text-white">
                {crediblePct}% Credible
              </span>
            </div>
            <div className="flex items-center justify-center flex-1">
              <span className="font-credit text-[11px] text-[#A8A29E]">
                {100 - crediblePct}%
              </span>
            </div>
          </>
        ) : (
          <>
            <div
              className="flex items-center justify-center bg-[#E7E5E4] transition-all"
              style={{ width: `${crediblePct}%` }}
            >
              <span className="font-credit text-[11px] text-[#A8A29E]">
                {crediblePct}%
              </span>
            </div>
            <div className="flex items-center justify-center flex-1 bg-[#292524]">
              <span className="font-credit text-[11px] font-semibold text-white">
                {100 - crediblePct}% Not Credible
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function YourResultCard({ round, articleMap, sourceMap }: { round: Round; articleMap: Map<string, Article>; sourceMap: Map<string, Source> }) {
  const article = articleMap.get(round.article_id);
  const vote = getUserVote(round.round_id);
  const source = article ? sourceMap.get(article.source_id) ?? null : null;
  if (!article) return null;

  const isWin = vote?.is_correct === true;
  const totalPool = round.total_credits_staked;
  const crediblePct =
    totalPool > 0
      ? Math.round((round.credible_credits / totalPool) * 100)
      : 50;
  const isCredibleResult =
    round.result === "credible" || round.result === "mostly_credible";

  return (
    <div className="rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_4px_16px_rgba(41,37,36,0.03)] space-y-3.5">
      {/* Top row: status + time */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0D9488]/20">
          <Check className="w-3.5 h-3.5 text-[#0D9488]" />
          <span className="font-credit text-[11px] font-semibold text-[#0D9488]">
            Settled
          </span>
        </div>
        <span className="font-credit text-xs text-[#A8A29E]">
          {timeAgo(round.closes_at)}
        </span>
      </div>

      {/* Headline */}
      <h3 className="text-lg font-bold text-[#292524] leading-snug tracking-tight">
        {article.headline}
      </h3>

      {/* Source row */}
      {source && (
        <div className="flex items-center gap-2 text-[#78716C]">
          <Globe className="w-4 h-4 text-[#A8A29E]" />
          <span className="font-credit text-xs">Source: {source.name}</span>
        </div>
      )}

      <div className="h-px bg-[#E7E5E4]" />

      {/* Truth row */}
      <div className="flex items-center gap-2">
        {isCredibleResult ? (
          <>
            <ShieldCheck className="w-[18px] h-[18px] text-[#0D9488]" />
            <span className="font-credit text-[13px] font-semibold text-[#0D9488]">
              Verified Credible
            </span>
          </>
        ) : (
          <>
            <ShieldX className="w-[18px] h-[18px] text-[#C2724A]" />
            <span className="font-credit text-[13px] font-semibold text-[#C2724A]">
              Not Credible
            </span>
          </>
        )}
      </div>

      {/* Payout section */}
      {vote && (
        <div className="flex gap-2">
          <div className="flex-1 rounded-lg bg-[#F1F1F1] p-3">
            <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E]">
              YOUR VOTE
            </p>
            <p className="font-credit text-sm font-bold text-[#C2724A] mt-1">
              {vote.vote_choice === "credible"
                ? "Credible"
                : vote.vote_choice === "not_credible"
                ? "Not Credible"
                : vote.vote_choice.replace("_", " ")}
            </p>
          </div>
          <div className="flex-1 rounded-lg bg-[#F1F1F1] p-3">
            <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E]">
              STAKED
            </p>
            <p className="font-credit text-sm font-bold text-[#292524] mt-1">
              {vote.credits_staked}
            </p>
          </div>
          <div
            className={`flex-1 rounded-lg p-3 ${
              isWin ? "bg-[#0D9488]/15" : "bg-[#C2724A]/10"
            }`}
          >
            <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E]">
              PAYOUT
            </p>
            <p
              className={`font-credit text-sm font-bold mt-1 ${
                isWin ? "text-[#0D9488]" : "text-[#C2724A]"
              }`}
            >
              {isWin
                ? `+${vote.payout_received}`
                : `-${vote.credits_staked}`}
            </p>
          </div>
        </div>
      )}

      {/* Community vote bar */}
      <CommunityBar crediblePct={crediblePct} result={round.result} />
    </div>
  );
}

function OtherRoundCard({ round, articleMap, sourceMap }: { round: Round; articleMap: Map<string, Article>; sourceMap: Map<string, Source> }) {
  const article = articleMap.get(round.article_id);
  const source = article ? sourceMap.get(article.source_id) ?? null : null;
  if (!article) return null;

  const totalPool = round.total_credits_staked;
  const crediblePct =
    totalPool > 0
      ? Math.round((round.credible_credits / totalPool) * 100)
      : 50;
  const isCredibleResult =
    round.result === "credible" || round.result === "mostly_credible";

  return (
    <div className="rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_4px_16px_rgba(41,37,36,0.03)] space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0D9488]/20">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
          <span className="font-credit text-[10px] font-semibold text-[#0D9488]">
            Settled
          </span>
        </div>
        <span className="font-credit text-xs text-[#A8A29E]">
          {timeAgo(round.closes_at)}
        </span>
      </div>

      <h3 className="text-base font-bold text-[#292524] leading-snug tracking-tight">
        {article.headline}
      </h3>

      <div className="flex items-center gap-2 flex-wrap">
        {source && (
          <>
            <Globe className="w-3.5 h-3.5 text-[#A8A29E]" />
            <span className="font-credit text-xs text-[#78716C]">
              Source: {source.name}
            </span>
          </>
        )}
        <span className="px-2 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[9px] font-bold tracking-wider text-[#C2724A]">
          {article.topic.toUpperCase()}
        </span>
      </div>

      <div className="h-px bg-[#E7E5E4]" />

      <div className="flex items-center gap-2">
        {isCredibleResult ? (
          <>
            <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
            <span className="font-credit text-xs font-semibold text-[#0D9488]">
              Verified Credible
            </span>
          </>
        ) : (
          <>
            <ShieldX className="w-4 h-4 text-[#C2724A]" />
            <span className="font-credit text-xs font-semibold text-[#C2724A]">
              Not Credible
            </span>
          </>
        )}
      </div>

      <div className="flex gap-2">
        <div className="flex-1 rounded-lg bg-[#F1F1F1] p-3">
          <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E]">
            TOTAL POOL
          </p>
          <p className="font-credit text-base font-bold text-[#292524] mt-1">
            {totalPool.toLocaleString()}
          </p>
        </div>
        <div className="flex-1 rounded-lg bg-[#F1F1F1] p-3">
          <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E]">
            VOTE SPLIT
          </p>
          <p className="font-credit text-base font-bold text-[#292524] mt-1">
            {crediblePct}% / {100 - crediblePct}%
          </p>
        </div>
      </div>

      <CommunityBar crediblePct={crediblePct} result={round.result} />
    </div>
  );
}

// ── Main Results Page ──

const REVEAL_SEEN_KEY = "truthstake_reveal_seen";

export default function ResultsPage() {
  const router = useRouter();
  const { user } = useUser();
  const [viewTab, setViewTab] = useState<ViewTab>("recent");
  const { data: settledRounds = [] } = useSettledRounds();
  const { data: articles = [] } = useArticles();
  const { data: sources = [] } = useSources();

  const articleMap = useMemo(() => new Map(articles.map(a => [a.article_id, a])), [articles]);
  const sourceMap = useMemo(() => new Map(sources.map(s => [s.source_id, s])), [sources]);

  const userRounds = settledRounds.filter(
    (r) => getUserVote(r.round_id) !== undefined
  );
  const otherRounds = settledRounds.filter(
    (r) => getUserVote(r.round_id) === undefined
  );

  // On fresh page load / refresh, redirect to reveal animation if not yet seen
  useEffect(() => {
    const seen = sessionStorage.getItem(REVEAL_SEEN_KEY);
    if (!seen && userRounds.length > 0) {
      router.replace("/results/reveal");
    }
  }, [router, userRounds.length]);

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <span className="text-2xl font-bold text-[#292524] tracking-tight">
          TruthStake
        </span>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F1F1] border border-[#E7E5E4]">
          <Coins className="w-4 h-4 text-[#C2724A]" />
          <span className="font-credit text-sm font-bold text-[#292524]">
            {user.credits.toLocaleString()}
          </span>
        </div>
      </header>

      {/* View Tabs */}
      <div className="flex gap-2 px-4 py-3 border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <button
          onClick={() => setViewTab("recent")}
          className={cn(
            "px-3.5 py-1.5 rounded-full text-xs font-medium transition-all",
            viewTab === "recent"
              ? "bg-[#C2724A] text-white font-semibold shadow-sm"
              : "bg-[#F1F1F1] text-[#78716C] hover:bg-[#E7E5E4]"
          )}
        >
          Recent
        </button>
        <button
          onClick={() => setViewTab("overall_sector")}
          className={cn(
            "px-3.5 py-1.5 rounded-full text-xs font-medium transition-all",
            viewTab === "overall_sector"
              ? "bg-[#C2724A] text-white font-semibold shadow-sm"
              : "bg-[#F1F1F1] text-[#78716C] hover:bg-[#E7E5E4]"
          )}
        >
          Overall Sector
        </button>
      </div>

      <div className="px-5 py-4 space-y-5 pb-28">
        {viewTab === "overall_sector" ? (
          <SourceCredibilityMap />
        ) : (
          <>
            {/* Title */}
            <h1 className="text-2xl font-bold text-[#292524] tracking-tight">
              Recent Results
            </h1>

            {/* Your Results */}
            {userRounds.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-[#292524]">
                    Your Results
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#C2724A]/10 font-credit text-xs font-semibold text-[#C2724A]">
                    {userRounds.length}
                  </span>
                </div>
                {userRounds.map((round) => (
                  <YourResultCard key={round.round_id} round={round} articleMap={articleMap} sourceMap={sourceMap} />
                ))}
              </div>
            )}

            {/* Other Rounds */}
            {otherRounds.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-base font-bold text-[#292524]">
                  Other Rounds
                </h2>
                {otherRounds.map((round) => (
                  <OtherRoundCard key={round.round_id} round={round} articleMap={articleMap} sourceMap={sourceMap} />
                ))}
              </div>
            )}

            {settledRounds.length === 0 && (
              <div className="py-20 text-center">
                <p className="text-sm text-[#A8A29E]">
                  No settled rounds yet. Check back later!
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
