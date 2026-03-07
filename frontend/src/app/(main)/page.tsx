"use client";

import { useRef, useState, useCallback } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TopicChip } from "@/components/shared/topic-chip";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { OddsBar } from "@/components/shared/odds-bar";
import { CreditDisplay } from "@/components/shared/credit-display";
import {
  CURRENT_USER,
  getArticle,
  getActiveRounds,
  getRecentComments,
  getCommentsForArticle,
} from "@/lib/data/fake";
import { TOPIC_LABELS, VOTE_CHOICE_CONFIG, type Topic, type VoteChoice } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import {
  Clock,
  TrendingUp,
  ChevronRight,
  ChevronLeft,
  MessageSquare,
  ThumbsUp,
  Globe,
  Link2,
} from "lucide-react";
import { useUser } from "@/lib/user-context";

// Hero picks: top articles matching user interests
const heroRounds = getActiveRounds()
  .filter((r) => {
    const article = getArticle(r.article_id);
    return article && CURRENT_USER.topics.includes(article.topic);
  })
  .slice(0, 5);

// Feed: grouped by user's topics
const feedGroups = CURRENT_USER.topics
  .map((topic) => ({
    topic,
    rounds: getActiveRounds().filter((r) => {
      const article = getArticle(r.article_id);
      return article?.topic === topic;
    }),
  }))
  .filter((g) => g.rounds.length > 0);

// Recent community comments
const recentComments = getRecentComments(6);

export default function HomePage() {
  const { user } = useUser();
  const [heroIndex, setHeroIndex] = useState(0);
  const activeHeroRound = heroRounds[heroIndex];
  const heroArticle = activeHeroRound ? getArticle(activeHeroRound.article_id) : null;

  // Swipe handling
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);
  const bannerRef = useRef<HTMLDivElement>(null);
  const [swiping, setSwiping] = useState(false);
  const [swipeOffset, setSwipeOffset] = useState(0);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    setSwiping(true);
    setSwipeOffset(0);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
    setSwipeOffset((touchEndX.current - touchStartX.current) * 0.3);
  }, []);

  const handleTouchEnd = useCallback(() => {
    setSwiping(false);
    setSwipeOffset(0);
    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 50) {
      if (diff > 0 && heroIndex < heroRounds.length - 1) setHeroIndex((i) => i + 1);
      else if (diff < 0 && heroIndex > 0) setHeroIndex((i) => i - 1);
    }
  }, [heroIndex]);

  const goPrev = () => heroIndex > 0 && setHeroIndex((i) => i - 1);
  const goNext = () => heroIndex < heroRounds.length - 1 && setHeroIndex((i) => i + 1);

  // Comments for hero article
  const heroComments = heroArticle
    ? getCommentsForArticle(heroArticle.article_id).slice(0, 3)
    : [];

  // Compute credible % for hero
  const heroTotal = activeHeroRound
    ? Object.values(activeHeroRound.tallies).reduce((s, v) => s + v, 0)
    : 0;
  const heroCrediblePct = heroTotal > 0 && activeHeroRound
    ? Math.round((activeHeroRound.tallies.credible / heroTotal) * 100)
    : 0;

  return (
    <div className="min-h-dvh bg-[#FAFAF9] pb-24">

      {/* ── Top Bar ── */}
      <header className="sticky top-0 z-20 bg-[#FAFAF9] border-b border-[#E7E5E4] px-5 py-4 flex items-center justify-between">
        <span className="text-[22px] font-bold text-[#292524] tracking-tight">
          TruthStake
        </span>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E7E5E4] shadow-sm">
          <Link2 className="w-4 h-4 text-[#C2724A]" />
          <span className="font-mono text-sm font-bold text-[#292524]">
            {user.credits.toLocaleString()}
          </span>
        </div>
      </header>

      <div className="space-y-5 pt-4">

        {/* ── Swipeable Hero Card ── */}
        <section className="relative px-4">
          <div
            ref={bannerRef}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="rounded-2xl bg-[#FEF6EE] border border-[#E7E5E4] shadow-sm overflow-hidden"
            style={{
              transform: swiping ? `translateX(${swipeOffset}px)` : undefined,
              transition: swiping ? "none" : "transform 0.25s ease-out",
            }}
          >
            {heroArticle && activeHeroRound && (
              <div className="p-5 space-y-4">

                {/* Row 1: Topic chip + LIVE + timer */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold tracking-widest text-[#78716C] bg-[#F0EDE8] px-2.5 py-1 rounded-md uppercase">
                    {TOPIC_LABELS[heroArticle.topic] ?? heroArticle.topic}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-[#C2724A]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C2724A] inline-block" />
                    LIVE
                  </span>
                  <div className="ml-auto flex items-center gap-1 text-[11px] text-[#78716C]">
                    <Clock className="h-3 w-3" />
                    <CountdownTimer closesAt={activeHeroRound.closes_at} />
                  </div>
                </div>

                {/* Headline */}
                <h1 className="text-[19px] font-bold text-[#292524] leading-snug tracking-tight">
                  {heroArticle.headline}
                </h1>

                {/* Stats row */}
                <div className="flex items-center gap-4 text-[12px] text-[#78716C]">
                  <span className="flex items-center gap-1">
                    <TrendingUp className="h-3.5 w-3.5" />
                    {activeHeroRound.total_credits_staked.toLocaleString()} staked
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="h-3.5 w-3.5" />
                    {getCommentsForArticle(heroArticle.article_id).length} comments
                  </span>
                </div>

                {/* Community Vote label */}
                <div>
                  <p className="text-[10px] font-bold tracking-widest text-[#78716C] uppercase mb-2">
                    Community Vote
                  </p>
                  {/* Progress bar */}
                  <div className="h-9 rounded-lg bg-[#C2724A] flex items-center justify-center">
                    <span className="text-white text-sm font-bold">
                      {heroCrediblePct}% Credible
                    </span>
                  </div>
                </div>

                {/* Percentage pills */}
                <div className="flex gap-2 flex-wrap">
                  {(Object.keys(VOTE_CHOICE_CONFIG) as VoteChoice[]).slice(0, 3).map((choice) => {
                    const config = VOTE_CHOICE_CONFIG[choice];
                    const pct = heroTotal > 0
                      ? Math.round((activeHeroRound.tallies[choice] / heroTotal) * 100)
                      : 0;
                    return (
                      <Link
                        key={choice}
                        href={`/article/${heroArticle.article_id}`}
                        className={cn(
                          "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-all hover:scale-[1.02]",
                          config.bgColor,
                          config.borderColor,
                          config.color
                        )}
                      >
                        <span className="font-mono font-bold">{pct}%</span>
                        <span>{config.label}</span>
                      </Link>
                    );
                  })}
                </div>

                {/* CTA */}
                <Link href={`/article/${heroArticle.article_id}`}>
                  <button className="flex items-center gap-2 bg-[#C2724A] hover:bg-[#B8603C] text-white text-[14px] font-bold px-5 py-3 rounded-xl transition-colors w-fit">
                    Read & Vote
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </Link>
              </div>
            )}
          </div>

          {/* Carousel dots */}
          {heroRounds.length > 1 && (
            <div className="flex items-center justify-center gap-3 mt-3">
              <button
                onClick={goPrev}
                disabled={heroIndex === 0}
                className="h-6 w-6 flex items-center justify-center rounded-full bg-[#F0EDE8] text-[#78716C] disabled:opacity-30"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <div className="flex gap-1.5">
                {heroRounds.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setHeroIndex(i)}
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      i === heroIndex ? "w-5 bg-[#C2724A]" : "w-1.5 bg-[#A8A29E]/40"
                    )}
                  />
                ))}
              </div>
              <button
                onClick={goNext}
                disabled={heroIndex === heroRounds.length - 1}
                className="h-6 w-6 flex items-center justify-center rounded-full bg-[#F0EDE8] text-[#78716C] disabled:opacity-30"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* ── Comments on this article ── */}
        {heroComments.length > 0 && (
          <section className="px-4 space-y-2">
            <p className="text-[10px] font-bold tracking-widest text-[#78716C] uppercase flex items-center gap-1.5">
              <MessageSquare className="h-3 w-3" />
              What people are saying
            </p>
            <div className="space-y-2">
              {heroComments.map((c) => (
                <Link key={c.comment_id} href={`/article/${heroArticle!.article_id}`}>
                  <div className="rounded-xl bg-white border border-[#E7E5E4] px-4 py-3 flex items-start gap-3 hover:bg-[#FAFAF9] transition-colors">
                    <div className="h-7 w-7 shrink-0 rounded-full bg-[#C2724A]/10 flex items-center justify-center text-[10px] font-bold text-[#C2724A] uppercase">
                      {c.username.slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-semibold text-[#292524] mb-0.5">{c.username}</p>
                      <p className="text-[12px] text-[#78716C] line-clamp-2 leading-relaxed">{c.content}</p>
                      <div className="flex items-center gap-1 mt-1.5 text-[10px] text-[#A8A29E]">
                        <ThumbsUp className="h-2.5 w-2.5" />
                        {c.upvotes} upvotes
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ── Source Credibility Map promo ── */}
        <section className="px-4">
          <Link href="/source-map">
            <div className="flex items-center gap-4 rounded-2xl bg-white border border-[#E7E5E4] px-5 py-4 hover:bg-[#FAFAF9] transition-colors cursor-pointer">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0D9488]/10">
                <Globe className="h-5 w-5 text-[#0D9488]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#292524] leading-tight">
                  Source Credibility Map
                </p>
                <p className="text-xs text-[#78716C] mt-0.5">
                  Explore publisher reliability across sectors
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-[#A8A29E] shrink-0" />
            </div>
          </Link>
        </section>

        {/* ── Community Pulse ── */}
        <section className="px-4 space-y-3">
          <h2 className="text-[10px] font-bold text-[#78716C] uppercase tracking-widest flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" />
            Community Pulse
          </h2>
          <div className="space-y-2">
            {recentComments.slice(0, 4).map((comment) => {
              const article = getArticle(comment.article_id);
              return (
                <Link key={comment.comment_id} href={`/article/${comment.article_id}`}>
                  <div className="rounded-xl bg-white border border-[#E7E5E4] p-3 flex items-start gap-3 hover:bg-[#FAFAF9] transition-colors">
                    <div className="h-8 w-8 shrink-0 rounded-full bg-[#C2724A]/10 flex items-center justify-center text-[11px] font-bold text-[#C2724A] uppercase">
                      {comment.username.slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-semibold text-[#292524]">{comment.username}</span>
                        {article && <TopicChip topic={article.topic} size="sm" />}
                      </div>
                      <p className="text-xs text-[#78716C] line-clamp-2 leading-relaxed">{comment.content}</p>
                      <div className="flex items-center gap-1 mt-1.5 text-[10px] text-[#A8A29E]">
                        <ThumbsUp className="h-2.5 w-2.5" />
                        {comment.upvotes}
                        {article && (
                          <>
                            <span className="mx-1">·</span>
                            <span className="truncate max-w-[180px]">{article.headline}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* ── Feed Section ── */}
        <section className="px-4 space-y-6">
          <h2 className="text-[10px] font-bold text-[#78716C] uppercase tracking-widest">
            For You
          </h2>

          {feedGroups.map(({ topic, rounds }) => (
            <div key={topic} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#292524]">
                  {TOPIC_LABELS[topic]}
                </h3>
                <Link href={`/topics?t=${topic}`} className="text-xs text-[#C2724A] font-medium">
                  See all
                </Link>
              </div>
              <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
                {rounds.map((round) => {
                  const article = getArticle(round.article_id);
                  if (!article) return null;
                  return <ArticleCard key={round.round_id} article={article} round={round} />;
                })}
              </div>
            </div>
          ))}

          <div className="space-y-3">
            <h3 className="text-lg font-bold text-[#292524]">Explore More</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {getActiveRounds()
                .filter((r) => {
                  const a = getArticle(r.article_id);
                  return a && !CURRENT_USER.topics.includes(a.topic);
                })
                .map((round) => {
                  const article = getArticle(round.article_id);
                  if (!article) return null;
                  return <ArticleCard key={round.round_id} article={article} round={round} wide />;
                })}
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}

function ArticleCard({
  article,
  round,
  wide,
}: {
  article: { article_id: string; headline: string; topic: Topic };
  round: {
    round_id: string;
    closes_at: string;
    total_credits_staked: number;
    status: string;
    tallies: {
      credible: number;
      mostly_credible: number;
      misleading: number;
      not_credible: number;
      satire: number;
    };
  };
  wide?: boolean;
}) {
  const commentCount = getCommentsForArticle(article.article_id).length;

  return (
    <Link href={`/article/${article.article_id}`}>
      <div
        className={cn(
          "p-4 space-y-2.5 rounded-2xl bg-white border border-[#E7E5E4] hover:bg-[#FAFAF9] transition-colors cursor-pointer",
          wide ? "w-full" : "w-[280px] shrink-0"
        )}
      >
        <div className="flex items-center gap-2">
          <TopicChip topic={article.topic} />
          {round.status === "open" && (
            <span className="text-[10px] font-semibold text-[#C2724A] border border-[#C2724A]/30 rounded-md px-1.5 py-0.5">
              OPEN
            </span>
          )}
        </div>
        <p className="text-sm font-semibold text-[#292524] leading-snug line-clamp-2">
          {article.headline}
        </p>
        <div className="flex items-center justify-between text-xs text-[#78716C]">
          <CountdownTimer closesAt={round.closes_at} />
          <div className="flex items-center gap-2">
            {commentCount > 0 && (
              <span className="flex items-center gap-0.5">
                <MessageSquare className="h-3 w-3" />
                {commentCount}
              </span>
            )}
            <CreditDisplay amount={round.total_credits_staked} size="sm" />
          </div>
        </div>
        <OddsBar tallies={round.tallies} showLabels={false} />
      </div>
    </Link>
  );
}
