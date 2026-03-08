"use client";

import { Suspense, useState, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CreditDisplay } from "@/components/shared/credit-display";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { useArticles, useActiveRounds } from "@/lib/queries";
import { TOPIC_LABELS, type Topic } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { Clock, Coins, Globe } from "lucide-react";
import { useUser } from "@/lib/user-context";

const FIXED_TABS: Topic[] = ["trending", "breaking"];

export default function TopicsPage() {
  return (
    <Suspense>
      <TopicsContent />
    </Suspense>
  );
}

function CommunityVoteBar({ crediblePct }: { crediblePct: number }) {
  return (
    <div className="space-y-1.5">
      <p className="font-credit text-[9px] font-medium tracking-wider text-[#A8A29E]">
        COMMUNITY VOTE
      </p>
      <div className="flex rounded overflow-hidden bg-[#F1F1F1] h-6">
        <div
          className="flex items-center justify-center bg-[#C2724A] transition-all"
          style={{ width: `${crediblePct}%` }}
        >
          <span className="font-credit text-[10px] font-semibold text-white">
            {crediblePct}% Credible
          </span>
        </div>
        <div className="flex items-center justify-center flex-1" />
      </div>
    </div>
  );
}

function TopicsContent() {
  const { user } = useUser();
  const searchParams = useSearchParams();
  const { data: articles = [] } = useArticles();
  const { data: activeRounds = [] } = useActiveRounds();

  const userTabs = (user.topics as Topic[]).filter(
    (t) => !FIXED_TABS.includes(t)
  );
  const ALL_TABS = [...FIXED_TABS, ...userTabs];
  const initialTopic = (searchParams.get("t") as Topic) || "trending";
  const [activeTopic, setActiveTopic] = useState<Topic>(
    ALL_TABS.includes(initialTopic) ? initialTopic : "trending"
  );

  // Build article map and round map
  const articleMap = useMemo(
    () => new Map(articles.map((a) => [a.article_id, a])),
    [articles]
  );

  // Get articles matching topic, with their rounds
  const topicArticles = useMemo(() => {
    return articles.filter((a) => a.topic === activeTopic);
  }, [articles, activeTopic]);

  // Map rounds by article_id
  const roundsByArticle = useMemo(
    () => new Map(activeRounds.map((r) => [r.article_id, r])),
    [activeRounds]
  );

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <span className="text-2xl font-bold text-[#292524] tracking-tight">
          TruthStake
        </span>
        <div className="flex items-center gap-2">
          <Link
            href="/source-map"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0D9488]/10 text-[#0D9488] hover:bg-[#0D9488]/20 transition-colors"
            title="Source Credibility Map"
          >
            <Globe className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F1F1] border border-[#E7E5E4]">
            <Coins className="w-4 h-4 text-[#C2724A]" />
            <span className="font-credit text-sm font-bold text-[#292524]">
              {user.credits.toLocaleString()}
            </span>
          </div>
        </div>
      </header>

      {/* Topic pills */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide px-6 py-3 border-b border-[#E7E5E4]">
        {ALL_TABS.map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => setActiveTopic(topic)}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap",
              activeTopic === topic
                ? "bg-[#C2724A] text-white font-semibold"
                : "bg-[#F1F1F1] text-[#78716C] hover:bg-[#E7E5E4]"
            )}
          >
            {TOPIC_LABELS[topic]}
          </button>
        ))}
      </div>

      {/* Article list */}
      <div className="px-6 py-4 space-y-4 pb-24">
        {topicArticles.length === 0 ? (
          <div className="py-20 text-center text-[#A8A29E] text-sm">
            No articles in this topic yet.
          </div>
        ) : (
          topicArticles.map((article) => {
            const round = roundsByArticle.get(article.article_id);

            const total = round?.total_credits_staked ?? 0;
            const crediblePct =
              total > 0 && round
                ? Math.round((round.credible_credits / total) * 100)
                : 50;

            return (
              <Link key={article.article_id} href={round ? "/vote" : `/article/${article.article_id}`}>
                <div className="rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_4px_16px_rgba(41,37,36,0.03)] space-y-3 hover:bg-[#FAFAF9] transition-colors cursor-pointer">
                  {/* Topic + status */}
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[10px] font-bold tracking-wider text-[#C2724A] uppercase">
                      {article.topic}
                    </span>
                    {round?.status === "open" && (
                      <span className="px-2 py-0.5 rounded-md border border-[#C2724A]/30 font-credit text-[10px] font-semibold text-[#C2724A]">
                        OPEN
                      </span>
                    )}
                  </div>

                  {/* Headline */}
                  <h2 className="text-lg font-bold text-[#292524] leading-snug tracking-tight">
                    {article.headline}
                  </h2>

                  {/* Description */}
                  <p className="text-sm text-[#78716C] leading-relaxed line-clamp-3">
                    {article.article_text.slice(0, 180)}...
                  </p>

                  {/* Stats row */}
                  {round && (
                    <>
                      <div className="flex items-center justify-between text-xs text-[#A8A29E] pt-1">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <CountdownTimer closesAt={round.closes_at} />
                        </span>
                        <CreditDisplay amount={round.total_credits_staked} size="sm" />
                      </div>
                      <CommunityVoteBar crediblePct={crediblePct} />
                    </>
                  )}
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
