"use client";

import { useRef, useState, useCallback } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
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
  Coins,
  TrendingUp,
  ChevronRight,
  MessageSquare,
  ThumbsUp,
  Globe,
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
  const heroArticle = activeHeroRound
    ? getArticle(activeHeroRound.article_id)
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
  const heroComments = heroArticle
    ? getCommentsForArticle(heroArticle.article_id).slice(0, 2)
    : [];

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
        {/* Coral glow — outer wide halo */}
        <div
          className="pointer-events-none absolute -inset-x-8 -top-14 -bottom-14 rounded-3xl"
          style={{
            background:
              "radial-gradient(ellipse 95% 85% at 50% 50%, rgba(220,110,60,0.95) 0%, rgba(210,100,55,0.70) 25%, rgba(194,114,74,0.35) 55%, transparent 75%)",
            filter: "blur(52px)",
          }}
        />
        {/* Coral glow — tight inner shimmer ring */}
        <div
          className="pointer-events-none absolute -inset-x-3 -top-4 -bottom-4 rounded-2xl"
          style={{
            background:
              "radial-gradient(ellipse 85% 75% at 50% 50%, rgba(255,140,80,0.50) 0%, rgba(220,110,60,0.20) 50%, transparent 70%)",
            filter: "blur(20px)",
          }}
        />

        <div
          ref={bannerRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="relative overflow-hidden rounded-2xl border border-[#C2724A]/60 bg-[#FDF6F0] shadow-[0_0_100px_rgba(220,110,60,0.80),0_0_48px_rgba(194,114,74,0.70),0_0_16px_rgba(255,140,80,0.60),0_4px_24px_rgba(194,114,74,0.40)]"
          style={{
            transform: swiping ? `translateX(${swipeOffset}px)` : undefined,
            transition: swiping ? "none" : "transform 0.3s ease-out",
          }}
        >
          {/* Inner warm tint overlay */}
          <div
            className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{
              background:
                "radial-gradient(ellipse 90% 60% at 85% 10%, rgba(194,114,74,0.22) 0%, transparent 60%)",
            }}
          />

          {heroArticle && activeHeroRound && (
            <div className="relative p-5 sm:p-6 space-y-4">
              {/* Topic + LIVE badge + timer */}
              <div className="flex items-center gap-2">
                {/* Topic pill */}
                <span className="px-3 py-1 rounded-full bg-[#F1EBE5] border border-[#E0C9B8] text-[11px] font-bold tracking-wider text-[#8B5E3C] uppercase">
                  {heroArticle.topic}
                </span>
                {/* Live pill */}
                <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E7E5E4] text-[11px] font-semibold text-[#292524]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C2724A] inline-block" />
                  LIVE
                </span>
                <div className="ml-auto flex items-center gap-1 text-[11px] text-[#78716C]">
                  <Clock className="h-3 w-3" />
                  <CountdownTimer closesAt={activeHeroRound.closes_at} />
                </div>
              </div>

              {/* Headline */}
              <h1 className="text-xl sm:text-2xl font-bold leading-tight tracking-tight text-[#1C1917]">
                {heroArticle.headline}
              </h1>

              {/* Stats row */}
              <div className="flex items-center gap-4 text-xs text-[#78716C]">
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
                  {getCommentsForArticle(heroArticle.article_id).length} comments
                </span>
              </div>

              {/* Community vote label + verdict pills */}
              <div className="space-y-2">
                <p className="font-credit text-[10px] font-medium tracking-widest text-[#A8A29E] uppercase">
                  Community Vote
                </p>

                {/* Verdict pills — Credible / Mostly / Not Credible */}
                {(() => {
                  const total = Object.values(activeHeroRound.tallies).reduce((s, v) => s + v, 0);
                  const picks: { key: VoteChoice; label: string; bg: string; border: string; text: string }[] = [
                    { key: "credible",        label: "Credible",     bg: "bg-[#E6FAF8]", border: "border-[#A7D9D4]", text: "text-[#0D9488]" },
                    { key: "mostly_credible", label: "Mostly",       bg: "bg-[#FDF6EC]", border: "border-[#E0C9A0]", text: "text-[#B8935A]" },
                    { key: "not_credible",    label: "Not Credible", bg: "bg-[#FEF0EC]", border: "border-[#EAB89A]", text: "text-[#C2724A]" },
                  ];
                  return (
                    <div className="flex gap-2">
                      {picks.map(({ key, label, bg, border, text }) => {
                        const pct = total > 0 ? Math.round((activeHeroRound.tallies[key] / total) * 100) : 0;
                        return (
                          <span
                            key={key}
                            className={cn(
                              "flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold",
                              bg, border, text
                            )}
                          >
                            <span className="font-credit font-bold">{pct}%</span>
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* CTA button */}
              <Link href={`/article/${heroArticle.article_id}`}>
                <button
                  type="button"
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2724A] hover:bg-[#A85D3A] text-white text-sm font-bold transition-colors mt-1"
                >
                  Read &amp; Vote
                  <ChevronRight className="h-4 w-4" />
                </button>
              </Link>
            </div>
          )}
        </div>

        {/* Dot indicators (no prev/next arrows — cleaner) */}
        <div className="flex items-center justify-center gap-1.5 mt-3">
          {heroRounds.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setHeroIndex(i)}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === heroIndex ? "w-6 bg-[#C2724A]" : "w-1.5 bg-[#D6D3D1]"
              )}
            />
          ))}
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
            const article = getArticle(comment.article_id);
            return (
              <Link
                key={comment.comment_id}
                href={`/article/${comment.article_id}`}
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
                const article = getArticle(round.article_id);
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
            {getActiveRounds()
              .filter((r) => {
                const a = getArticle(r.article_id);
                return a && !CURRENT_USER.topics.includes(a.topic);
              })
              .map((round) => {
                const article = getArticle(round.article_id);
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
  const commentCount = getCommentsForArticle(article.article_id).length;

  return (
    <Link href={`/article/${article.article_id}`}>
      <Card
        className={cn(
          "p-4 space-y-2.5 hover:bg-[#FAFAF9] transition-colors cursor-pointer border-[#E7E5E4] bg-white",
          wide ? "w-full" : "w-[280px] shrink-0"
        )}
      >
        <div className="flex items-center gap-2">
          <TopicChip topic={article.topic} />
          {round.status === "open" && (
            <span className="px-2 py-0.5 rounded-full border border-[#C2724A]/30 text-[10px] font-semibold text-[#C2724A]">
              OPEN
            </span>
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
