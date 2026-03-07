"use client";

import { useRef, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { TopicChip } from "@/components/shared/topic-chip";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { OddsBar } from "@/components/shared/odds-bar";
import { CreditDisplay } from "@/components/shared/credit-display";
import {
  useActiveRounds,
  useArticles,
  useRecentComments,
  useCommentsForArticle,
} from "@/lib/queries";
import { TOPIC_LABELS, VOTE_CHOICE_CONFIG, type Topic, type VoteChoice } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import {
  Clock,
  Coins,
  TrendingUp,
  ChevronRight,
  MessageSquare,
  ThumbsUp,
  Globe,
} from "lucide-react";
import { useUser } from "@/lib/user-context";

export default function HomePage() {
  const { user } = useUser();
  const { data: activeRounds = [] } = useActiveRounds();
  const { data: articles = [] } = useArticles();
  const { data: recentComments = [] } = useRecentComments(6);

  const articleMap = useMemo(() => new Map(articles.map(a => [a.article_id, a])), [articles]);

  const heroRounds = useMemo(() =>
    activeRounds
      .filter((r) => {
        const article = articleMap.get(r.article_id);
        return article && user.topics.includes(article.topic);
      })
      .slice(0, 5),
    [activeRounds, articleMap, user.topics]
  );

  const feedGroups = useMemo(() =>
    (user.topics as Topic[])
      .map((topic) => ({
        topic,
        rounds: activeRounds.filter((r) => {
          const article = articleMap.get(r.article_id);
          return article?.topic === topic;
        }),
      }))
      .filter((g) => g.rounds.length > 0),
    [activeRounds, articleMap, user.topics]
  );

  const [heroIndex, setHeroIndex] = useState(0);
  const activeHeroRound = heroRounds[heroIndex];
  const heroArticle = activeHeroRound
    ? articleMap.get(activeHeroRound.article_id) ?? null
    : null;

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
    const diff = touchEndX.current - touchStartX.current;
    setSwipeOffset(diff * 0.3);
  }, []);

  const handleTouchEnd = useCallback(() => {
    setSwiping(false);
    setSwipeOffset(0);
    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 50) {
      if (diff > 0 && heroIndex < heroRounds.length - 1) {
        setHeroIndex((i) => i + 1);
      } else if (diff < 0 && heroIndex > 0) {
        setHeroIndex((i) => i - 1);
      }
    }
  }, [heroIndex]);

  // Comments for the hero article
  const { data: heroArticleComments = [] } = useCommentsForArticle(heroArticle?.article_id);
  const heroComments = heroArticleComments.slice(0, 2);

  // Totals for the hero round
  const totalStaked = activeHeroRound?.total_credits_staked ?? 0;
  const crediblePct =
    activeHeroRound && activeHeroRound.total_credits_staked > 0
      ? Math.round(
          (activeHeroRound.credible_credits /
            activeHeroRound.total_credits_staked) *
            100
        )
      : 50;

  // Vote split pills
  const notCrediblePct = activeHeroRound && activeHeroRound.total_credits_staked > 0
    ? Math.round(
        ((activeHeroRound.tallies.not_credible + activeHeroRound.tallies.misleading) /
          activeHeroRound.total_credits_staked) *
          100
      )
    : 0;
  const mostlyPct = activeHeroRound && activeHeroRound.total_credits_staked > 0
    ? Math.round(
        (activeHeroRound.tallies.mostly_credible /
          activeHeroRound.total_credits_staked) *
          100
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* ── Top bar ── */}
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

      {/* ── Swipeable Hero Banner ── */}
      <section className="relative px-4 sm:px-6">
        {/* Glow backdrop — large shinny halo */}
        <div
          className="absolute -inset-x-8 -top-12 -bottom-8 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 120% 90% at 50% 50%, rgba(194,114,74,1.0) 0%, rgba(220,130,80,0.80) 20%, rgba(184,147,90,0.55) 45%, rgba(194,114,74,0.20) 68%, transparent 85%)",
            filter: "blur(52px)",
          }}
        />
        {/* Second, wider shimmer ring */}
        <div
          className="absolute -inset-x-16 -top-16 -bottom-12 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 140% 110% at 50% 50%, rgba(194,114,74,0.35) 0%, rgba(184,147,90,0.18) 50%, transparent 75%)",
            filter: "blur(72px)",
          }}
        />

        {/* Card */}
        <div
          ref={bannerRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="relative overflow-hidden rounded-2xl bg-white/95 border border-[#C2724A]/60 shadow-[0_0_80px_rgba(194,114,74,0.65),0_0_30px_rgba(220,130,80,0.50),0_8px_32px_rgba(194,114,74,0.40)]"
          style={{
            transform: swiping ? `translateX(${swipeOffset}px)` : undefined,
            transition: swiping ? "none" : "transform 0.3s ease-out",
          }}
        >
          {/* Warm tint inside the card */}
          <div
            className="absolute inset-0 pointer-events-none rounded-2xl"
            style={{
              background:
                "radial-gradient(ellipse at 75% 0%, rgba(194,114,74,0.22) 0%, rgba(184,147,90,0.10) 50%, transparent 75%)",
            }}
          />

          {heroArticle && activeHeroRound && (
            <div className="relative p-5 sm:p-6 space-y-4">
              {/* Topic + LIVE + countdown */}
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#C2724A]/10 font-credit text-[10px] font-bold tracking-wider text-[#C2724A] uppercase">
                  {heroArticle.topic}
                </span>
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#B8935A]/40 font-credit text-[10px] font-semibold text-[#B8935A]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B8935A] animate-pulse" />
                  LIVE
                </span>
                <div className="ml-auto flex items-center gap-1 text-[11px] text-[#A8A29E]">
                  <Clock className="h-3 w-3" />
                  <span className="font-credit">
                    <CountdownTimer closesAt={activeHeroRound.closes_at} />
                  </span>
                </div>
              </div>

              {/* Headline */}
              <h1 className="text-xl sm:text-2xl font-bold leading-tight tracking-tight text-[#292524]">
                {heroArticle.headline}
              </h1>

              {/* Stats row */}
              <div className="flex items-center gap-4 text-xs text-[#A8A29E]">
                <span className="flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" />
                  <span className="font-credit">
                    {totalStaked.toLocaleString()} staked
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" />
                  <span className="font-credit">
                    {heroArticleComments.length} comments
                  </span>
                </span>
              </div>

              {/* Community vote label */}
              <p className="font-credit text-[10px] font-semibold tracking-[1px] text-[#A8A29E]">
                COMMUNITY VOTE
              </p>

              {/* Big credibility bar */}
              <div className="h-11 rounded-xl overflow-hidden bg-[#F1F1F1]">
                <div
                  className="h-full flex items-center justify-center bg-[#C2724A] transition-all"
                  style={{ width: `${crediblePct}%` }}
                >
                  <span className="font-credit text-sm font-bold text-white">
                    {crediblePct}% Credible
                  </span>
                </div>
              </div>

              {/* Split pills */}
              <div className="flex gap-2">
                <span className="flex-1 text-center px-2 py-1.5 rounded-lg border border-[#0D9488]/40 font-credit text-[11px] font-semibold text-[#0D9488] bg-[#0D9488]/5">
                  {crediblePct}% Credible
                </span>
                <span className="flex-1 text-center px-2 py-1.5 rounded-lg border border-[#B8935A]/40 font-credit text-[11px] font-semibold text-[#B8935A] bg-[#B8935A]/5">
                  {mostlyPct}% Mostly
                </span>
                <span className="flex-1 text-center px-2 py-1.5 rounded-lg border border-[#C2724A]/40 font-credit text-[11px] font-semibold text-[#C2724A] bg-[#C2724A]/5">
                  {notCrediblePct}% Not Credible
                </span>
              </div>

              {/* CTA */}
              <Link href={"/vote"}>
                <button className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C2724A] text-white text-sm font-bold shadow-[0_4px_16px_rgba(194,114,74,0.3)] hover:bg-[#A85D3A] transition-colors active:scale-[0.98]">
                  Read &amp; Vote
                  <ChevronRight className="h-4 w-4" />
                </button>
              </Link>
            </div>
          )}
        </div>

        {/* Dot indicators */}
        <div className="flex items-center justify-center gap-2 mt-3">
          {heroRounds.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setHeroIndex(i)}
              className={cn(
                "rounded-full transition-all duration-300",
                i === heroIndex
                  ? "w-6 h-2 bg-[#C2724A]"
                  : "w-2 h-2 bg-[#E7E5E4]"
              )}
            />
          ))}
        </div>

        {/* ── Community Pulse inline below dots ── */}
        {heroComments.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-[#78716C]" />
              <span className="font-credit text-[10px] font-semibold tracking-[1px] text-[#78716C]">
                COMMUNITY PULSE
              </span>
            </div>
            {heroComments.map((comment) => {
              const article = articleMap.get(comment.article_id);
              return (
                <Link
                  key={comment.comment_id}
                  href={"/vote"}
                >
                  <div className="flex items-start gap-3 rounded-2xl bg-white border border-[#E7E5E4] px-4 py-3.5 shadow-[0_2px_8px_rgba(41,37,36,0.04)]">
                    {/* Avatar */}
                    <div className="w-9 h-9 rounded-full bg-[#F1F1F1] flex items-center justify-center shrink-0">
                      <span className="font-credit text-[11px] font-bold text-[#78716C]">
                        {comment.username.slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-[#292524]">
                          {comment.username}
                        </span>
                        {article && (
                          <span className="px-2 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[9px] font-bold tracking-wider text-[#C2724A] uppercase">
                            {article.topic}
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] leading-relaxed text-[#78716C] line-clamp-2">
                        {comment.content}
                      </p>
                      <div className="flex items-center gap-1 text-[#A8A29E]">
                        <ThumbsUp className="h-3 w-3" />
                        <span className="font-credit text-[11px]">
                          {comment.upvotes}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Source Credibility Map promo ── */}
      <section className="px-4 sm:px-6">
        <Link href="/source-map">
          <div className="flex items-center gap-4 rounded-2xl bg-white border border-[#E7E5E4] px-5 py-4 shadow-[0_4px_16px_rgba(41,37,36,0.03)] hover:bg-[#FAFAF9] transition-colors cursor-pointer">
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

      {/* ── Community Pulse feed ── */}
      <section className="px-4 sm:px-6 space-y-3">
        <div className="flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5 text-[#78716C]" />
          <h2 className="font-credit text-[10px] font-semibold tracking-[1px] text-[#78716C]">
            COMMUNITY PULSE
          </h2>
        </div>
        <div className="space-y-2">
          {recentComments.slice(0, 4).map((comment) => {
            const article = articleMap.get(comment.article_id);
            return (
              <Link
                key={comment.comment_id}
                href={"/vote"}
              >
                <div className="flex items-start gap-3 rounded-2xl bg-white border border-[#E7E5E4] px-4 py-3.5 shadow-[0_2px_8px_rgba(41,37,36,0.03)]">
                  <div className="w-9 h-9 rounded-full bg-[#F1F1F1] flex items-center justify-center shrink-0">
                    <span className="font-credit text-[11px] font-bold text-[#78716C]">
                      {comment.username.slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-[#292524]">
                        {comment.username}
                      </span>
                      {article && (
                        <span className="px-2 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[9px] font-bold tracking-wider text-[#C2724A] uppercase">
                          {article.topic}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#78716C] line-clamp-2">
                      {comment.content}
                    </p>
                    <div className="flex items-center gap-1 text-[#A8A29E]">
                      <ThumbsUp className="h-3 w-3" />
                      <span className="font-credit text-[11px]">
                        {comment.upvotes}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ── Feed Section ── */}
      <section className="px-4 sm:px-6 space-y-6">
        <h2 className="font-credit text-[10px] font-semibold tracking-[1px] text-[#78716C]">
          FOR YOU
        </h2>

        {feedGroups.map(({ topic, rounds }) => (
          <div key={topic} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#292524] tracking-tight">
                {TOPIC_LABELS[topic]}
              </h3>
              <Link
                href={`/topics?t=${topic}`}
                className="text-xs font-medium text-[#C2724A]"
              >
                See all
              </Link>
            </div>

            <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
              {rounds.map((round) => {
                const article = articleMap.get(round.article_id);
                if (!article) return null;
                return (
                  <ArticleCard
                    key={round.round_id}
                    article={article}
                    round={round}
                  />
                );
              })}
            </div>
          </div>
        ))}

        {/* Explore more */}
        <div className="space-y-3">
          <h3 className="text-lg font-bold text-[#292524] tracking-tight">
            Explore More
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {activeRounds
              .filter((r) => {
                const a = articleMap.get(r.article_id);
                return a && !user.topics.includes(a.topic);
              })
              .map((round) => {
                const article = articleMap.get(round.article_id);
                if (!article) return null;
                return (
                  <ArticleCard
                    key={round.round_id}
                    article={article}
                    round={round}
                    wide
                  />
                );
              })}
          </div>
        </div>
      </section>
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
  const { data: articleComments = [] } = useCommentsForArticle(article.article_id);
  const commentCount = articleComments.length;

  return (
    <Link href={"/vote"}>
      <Card
        className={cn(
          "p-4 space-y-2.5 hover:bg-[#FAFAF9] transition-colors cursor-pointer border-[#E7E5E4] bg-white",
          wide ? "w-full" : "w-[280px] shrink-0"
        )}
      >
        <div className="flex items-center gap-2">
          <TopicChip topic={article.topic} />
          {round.status === "open" && (
            <span className="px-2 py-0.5 rounded-md border border-[#C2724A]/30 font-credit text-[9px] font-semibold text-[#C2724A]">
              OPEN
            </span>
          )}
        </div>
        <p className="text-sm font-semibold leading-snug line-clamp-2 text-[#292524]">
          {article.headline}
        </p>
        <div className="flex items-center justify-between text-xs text-[#A8A29E]">
          <span className="font-credit">
            <CountdownTimer closesAt={round.closes_at} />
          </span>
          <div className="flex items-center gap-2">
            {commentCount > 0 && (
              <span className="flex items-center gap-0.5">
                <MessageSquare className="h-3 w-3" />
                <span className="font-credit">{commentCount}</span>
              </span>
            )}
            <CreditDisplay amount={round.total_credits_staked} size="sm" />
          </div>
        </div>
        <OddsBar tallies={round.tallies} showLabels={false} />
      </Card>
    </Link>
  );
}


