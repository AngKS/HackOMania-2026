"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Coins, Globe, ShieldCheck, ShieldX, Check } from "lucide-react";
import {
  getSettledRounds,
  getArticle,
  getSource,
  getUserVote,
  PUBLISHERS,
} from "@/lib/data/fake";
import type { Round } from "@/lib/schemas";
import { useUser } from "@/lib/user-context";
import SourceCredibilityMap from "@/components/shared/source-credibility-map";

type Tab = "round" | "publisher" | "sector";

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

function YourResultCard({ round }: { round: Round }) {
  const article = getArticle(round.article_id);
  const vote = getUserVote(round.round_id);
  const source = article ? getSource(article.source_id) : null;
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

function OtherRoundCard({ round }: { round: Round }) {
  const article = getArticle(round.article_id);
  const source = article ? getSource(article.source_id) : null;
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
      {/* Top row */}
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

      {/* Headline */}
      <h3 className="text-base font-bold text-[#292524] leading-snug tracking-tight">
        {article.headline}
      </h3>

      {/* Source row */}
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

      {/* Truth row */}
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

      {/* Round stats */}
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

      {/* Community vote bar */}
      <CommunityBar crediblePct={crediblePct} result={round.result} />
    </div>
  );
}

export default function ResultsPage() {
  const router = useRouter();
  const { user } = useUser();
  const [tab, setTab] = useState<Tab>("round");
  const settledRounds = getSettledRounds();

  // Always redirect to reveal flow (no backend yet)
  useEffect(() => {
    const hasUserRounds = settledRounds.some((r) => getUserVote(r.round_id) !== undefined);
    if (hasUserRounds) {
      router.replace("/results/reveal");
    }
  }, [router, settledRounds]);

  // Rounds user voted on
  const userRounds = settledRounds.filter(
    (r) => getUserVote(r.round_id) !== undefined
  );
  // Rounds user didn't vote on
  const otherRounds = settledRounds.filter(
    (r) => getUserVote(r.round_id) === undefined
  );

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

      <div className="px-6 py-4 space-y-5 pb-6">
        {/* Title */}
        <h1 className="text-2xl font-bold text-[#292524] tracking-tight">
          Results
        </h1>

        {/* Pill tabs */}
        <div className="flex rounded-full bg-[#F1F1F1] p-0.5">
          {(["round", "publisher", "sector"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-full py-2 text-[13px] font-medium transition-all capitalize ${
                tab === t
                  ? "bg-white text-[#292524] shadow-sm"
                  : "text-[#A8A29E]"
              }`}
            >
              {t === "round" ? "Round" : t === "publisher" ? "Publisher" : "Sector"}
            </button>
          ))}
        </div>

        {/* ── Round tab ── */}
        {tab === "round" && (
          <>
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
                  <YourResultCard key={round.round_id} round={round} />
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
                  <OtherRoundCard key={round.round_id} round={round} />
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

        {/* ── Publisher tab ── */}
        {tab === "publisher" && (
          <div className="space-y-3">
            <p className="font-credit text-[10px] font-semibold tracking-[1px] text-[#78716C]">
              PUBLISHER CREDIBILITY
            </p>
            {PUBLISHERS.slice().sort((a, b) => b.credibility - a.credibility).map((pub) => {
              const isHigh = pub.credibility >= 75;
              const isMid = pub.credibility >= 50 && pub.credibility < 75;
              const barColor = isHigh ? "#0D9488" : isMid ? "#B8935A" : "#C2724A";
              return (
                <div
                  key={pub.id}
                  className="rounded-xl bg-white border border-[#E7E5E4] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-[#292524]">{pub.name}</p>
                      <p className="font-credit text-[10px] text-[#A8A29E] capitalize mt-0.5">
                        {pub.sector.replace(/_/g, " ")}
                      </p>
                    </div>
                    <span
                      className="font-credit text-lg font-bold"
                      style={{ color: barColor }}
                    >
                      {pub.credibility}%
                    </span>
                  </div>
                  {/* Credibility bar */}
                  <div className="h-1.5 rounded-full bg-[#F1F1F1] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pub.credibility}%`, backgroundColor: barColor }}
                    />
                  </div>
                  {/* Badge */}
                  <div className="flex items-center gap-1.5">
                    {isHigh ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
                    ) : (
                      <ShieldX className="w-3.5 h-3.5 text-[#C2724A]" />
                    )}
                    <span
                      className="font-credit text-[10px] font-semibold"
                      style={{ color: barColor }}
                    >
                      {isHigh ? "High Credibility" : isMid ? "Mixed" : "Low Credibility"}
                    </span>
                    <span className="font-credit text-[10px] text-[#A8A29E] ml-auto">
                      {pub.region === "sg" ? "Singapore" : "International"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Sector tab ── */}
        {tab === "sector" && (
          <div className="space-y-3">
            <p className="font-credit text-[10px] font-semibold tracking-[1px] text-[#78716C]">
              SOURCE CREDIBILITY MAP
            </p>
            <SourceCredibilityMap />
          </div>
        )}
      </div>
    </div>
  );
}
