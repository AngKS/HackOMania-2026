"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getArticle, getRoundForArticle, getSource, SOURCES } from "@/lib/data/fake";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Clock,
  Lock,
  MessageSquare,
  ShieldQuestion,
} from "lucide-react";
import { CountdownTimer } from "@/components/shared/countdown-timer";

export default function ArticleViewPage() {
  const params = useParams();
  const router = useRouter();
  const articleId = params.id as string;
  const article = getArticle(articleId);
  const round = article ? getRoundForArticle(article.article_id) : null;
  const source = article ? getSource(article.source_id) : null;

  const [canVote, setCanVote] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  // Pick some "back sources" to show when settled
  const isSettled = round?.status === "settled";
  const backSources = isSettled
    ? SOURCES.filter((s) => s.is_credible).slice(0, 3)
    : [];

  const crediblePct =
    round && round.total_credits_staked > 0
      ? Math.round((round.credible_credits / round.total_credits_staked) * 100)
      : 50;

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

  if (!article || !round) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-[#A8A29E]">
        Article not found
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#FAFAF9] pb-28">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-[#E7E5E4] bg-[#FAFAF9]/80 backdrop-blur-xl px-4 py-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F1F1F1] hover:bg-[#E7E5E4] transition-colors"
        >
          <ArrowLeft className="h-4 w-4 text-[#292524]" />
        </button>
        <span className="text-sm font-semibold text-[#292524]">Article</span>
      </div>

      <article className="mx-auto max-w-2xl px-5 py-6 sm:px-8">
        {/* Topic + status row */}
        <div className="flex items-center gap-2 mb-4">
          <span className="px-2.5 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[10px] font-bold tracking-wider text-[#C2724A] uppercase">
            {article.topic}
          </span>
          {round.status === "open" && (
            <span className="px-2 py-0.5 rounded-md border border-[#C2724A]/30 font-credit text-[10px] font-semibold text-[#C2724A]">
              LIVE
            </span>
          )}
          <div className="ml-auto flex items-center gap-1 text-xs text-[#A8A29E]">
            <Clock className="h-3 w-3" />
            <span className="font-credit">
              {round.status === "open" ? <CountdownTimer closesAt={round.closes_at} /> : "Settled"}
            </span>
          </div>
        </div>

        {/* Headline */}
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-[#292524] mb-6">
          {article.headline}
        </h1>

        {/* Article text */}
        <div className="space-y-4 mb-8">
          {article.article_text.split("\n\n").map((paragraph, i) => (
            <p
              key={i}
              className="text-sm leading-relaxed text-[#292524]/85"
            >
              {paragraph}
            </p>
          ))}
        </div>

        {/* Scroll sentinel */}
        <div ref={endRef} className="h-1" />

        {/* Source hidden notice */}
        {!isSettled && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[#E7E5E4] bg-[#F1F1F1]/50 px-4 py-3 mb-6">
            <ShieldQuestion className="h-4 w-4 text-[#C2724A] shrink-0" />
            <p className="text-xs text-[#78716C]">
              Source hidden until market closes
            </p>
          </div>
        )}

        {/* Back sources (shown after settlement) */}
        {isSettled && (
          <div className="mb-6 space-y-2">
            <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E]">
              BACK SOURCES
            </p>
            <div className="flex flex-wrap gap-2">
              {backSources.map((s) => (
                <span
                  key={s.source_id}
                  className="px-3 py-1.5 rounded-lg bg-[#F1F1F1] text-xs text-[#78716C] font-medium"
                >
                  {s.name}
                </span>
              ))}
              {source && (
                <span className="px-3 py-1.5 rounded-lg bg-[#F1F1F1] text-xs text-[#78716C] font-medium">
                  {source.domain}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Community vote */}
        <div className="space-y-2 mb-4">
          <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E]">
            COMMUNITY VOTE
          </p>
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
        </div>

        {/* Read prompt */}
        {!canVote && (
          <p className="text-center text-xs text-[#A8A29E] mb-2">
            Ready to stake your verdict?
          </p>
        )}
      </article>

      {/* Fixed bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-[#E7E5E4] bg-[#FAFAF9]/90 backdrop-blur-xl px-5 py-4 safe-bottom">
        <div className="mx-auto max-w-2xl">
          {canVote ? (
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
    </div>
  );
}
