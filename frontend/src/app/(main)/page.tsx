"use client";

import { useRef, useState, useCallback, useEffect, useMemo } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  ChevronLeft,
  Flame,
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
    setSwipeOffset(diff * 0.3); // dampened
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

  const goPrev = () => heroIndex > 0 && setHeroIndex((i) => i - 1);
  const goNext = () =>
    heroIndex < heroRounds.length - 1 && setHeroIndex((i) => i + 1);

  // Comments for the hero article
  const { data: heroArticleComments = [] } = useCommentsForArticle(heroArticle?.article_id);
  const heroComments = heroArticleComments.slice(0, 2);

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
      <section className="relative">
        <div
          ref={bannerRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="relative overflow-hidden rounded-2xl mx-4 sm:mx-6 bg-white border border-[#E7E5E4] shadow-[0_4px_16px_rgba(41,37,36,0.03)]"
          style={{
            transform: swiping ? `translateX(${swipeOffset}px)` : undefined,
            transition: swiping ? "none" : "transform 0.3s ease-out",
          }}
        >
          {heroArticle && activeHeroRound && (
            <div className="p-5 sm:p-6 space-y-4">
              {/* Topic + status */}
              <div className="flex items-center gap-2">
                <TopicChip topic={heroArticle.topic} />
                <Badge
                  variant="outline"
                  className="text-[10px] border-primary/30 text-primary"
                >
                  LIVE
                </Badge>
                <div className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  <CountdownTimer closesAt={activeHeroRound.closes_at} />
                </div>
              </div>

              {/* Headline */}
              <h1 className="font-headline text-xl sm:text-2xl font-bold leading-tight tracking-tight">
                {heroArticle.headline}
              </h1>

              {/* Stats row */}
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" />
                  <CreditDisplay
                    amount={activeHeroRound.total_credits_staked}
                    size="sm"
                    showIcon={false}
                  />{" "}
                  staked
                </span>
                <span className="flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" />
                  {heroArticleComments.length} comments
                </span>
              </div>

              {/* Vote options with percentages */}
              <OddsBar tallies={activeHeroRound.tallies} />

              {/* Vote option buttons */}
              <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
                {(Object.keys(VOTE_CHOICE_CONFIG) as VoteChoice[]).map((choice) => {
                  const config = VOTE_CHOICE_CONFIG[choice];
                  const total = Object.values(activeHeroRound.tallies).reduce((s, v) => s + v, 0);
                  const pct = total > 0
                    ? Math.round((activeHeroRound.tallies[choice] / total) * 100)
                    : 0;
                  return (
                    <Link
                      key={choice}
                      href={"/vote"}
                      className={cn(
                        "shrink-0 flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-all hover:scale-[1.02]",
                        config.bgColor,
                        config.borderColor,
                        config.color
                      )}
                    >
                      <span className="font-credit font-bold">{pct}%</span>
                      <span>{config.label}</span>
                    </Link>
                  );
                })}
              </div>

              {/* CTA */}
              <Link href={"/vote"}>
                <Button size="sm" className="font-semibold mt-1">
                  Read & Vote
                  <ChevronRight className="ml-1 h-3 w-3" />
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Carousel controls */}
        <div className="flex items-center justify-center gap-3 mt-3 px-4">
          <button
            type="button"
            onClick={goPrev}
            disabled={heroIndex === 0}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground disabled:opacity-30 transition-all"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {/* Dot indicators */}
          <div className="flex gap-1.5">
            {heroRounds.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setHeroIndex(i)}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === heroIndex
                    ? "w-6 bg-primary"
                    : "w-1.5 bg-muted-foreground/30"
                )}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={goNext}
            disabled={heroIndex === heroRounds.length - 1}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground disabled:opacity-30 transition-all"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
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

      {/* ── Community Pulse ── */}
      <section className="px-4 sm:px-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" />
            Community Pulse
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
                <Card className="p-3 border-[#E7E5E4] bg-white hover:bg-[#FAFAF9] transition-colors cursor-pointer">
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold uppercase">
                      {comment.username.slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-semibold">
                          {comment.username}
                        </span>
                        {article && (
                          <TopicChip topic={article.topic} size="sm" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {comment.content}
                      </p>
                      <div className="flex items-center gap-1 mt-1.5 text-[10px] text-muted-foreground">
                        <ThumbsUp className="h-2.5 w-2.5" />
                        {comment.upvotes}
                        {article && (
                          <>
                            <span className="mx-1">&middot;</span>
                            <span className="truncate max-w-[180px]">
                              {article.headline}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ── Feed Section ── */}
      <section className="px-4 sm:px-6 space-y-6">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">
          For You
        </h2>

        {feedGroups.map(({ topic, rounds }) => (
          <div key={topic} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-lg font-semibold">
                {TOPIC_LABELS[topic]}
              </h3>
              <Link
                href={`/topics?t=${topic}`}
                className="text-xs text-primary font-medium"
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

        {/* All active rounds not in user's topics */}
        <div className="space-y-3">
          <h3 className="font-headline text-lg font-semibold">Explore More</h3>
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
            <Badge
              variant="outline"
              className="text-[10px] border-primary/30 text-primary"
            >
              OPEN
            </Badge>
          )}
        </div>
        <p className="font-headline text-sm font-semibold leading-snug line-clamp-2">
          {article.headline}
        </p>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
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
      </Card>
    </Link>
  );
}
