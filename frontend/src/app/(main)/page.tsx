"use client";

import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { TopicChip } from "@/components/shared/topic-chip";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import {
  useArticles,
  useActiveRounds,
  useSettledRounds,
  useSources,
} from "@/lib/queries";
import { TOPIC_LABELS, type Topic } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { useRoundStream } from "@/hooks/use-round-stream";
import { MiniSparkline } from "@/components/charts/mini-sparkline";
import {
  BarChart3,
  Clock,
  Coins,
  ChevronRight,
  Globe,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Flame,
} from "lucide-react";
import { useUser } from "@/lib/user-context";
import type { OddsDataPoint } from "@/lib/schemas";

type SourceLeaderboardItem = {
  source_id: string;
  name: string;
  total_rounds: number;
  correctly_voted_rounds: number;
  community_credibility_pct: number | null;
};

function HeroMomentumChart({
  roundId,
  crediblePct,
  totalCredits,
}: {
  roundId: string;
  crediblePct: number;
  totalCredits: number;
}) {
  const { dataPoints } = useRoundStream(roundId);

  const chartData = useMemo<OddsDataPoint[]>(() => {
    if (dataPoints.length >= 2) return dataPoints;

    const fallbackPct = Math.min(94, Math.max(6, crediblePct || 50));
    const credibleCredits = Math.round((totalCredits * fallbackPct) / 100);
    const notCredibleCredits = Math.max(totalCredits - credibleCredits, 0);

    return [
      {
        timestamp: 0,
        timeLabel: "",
        credible_credits: credibleCredits,
        not_credible_credits: notCredibleCredits,
        credible_pct: fallbackPct,
        not_credible_pct: 100 - fallbackPct,
      },
      {
        timestamp: 1,
        timeLabel: "",
        credible_credits: credibleCredits,
        not_credible_credits: notCredibleCredits,
        credible_pct: fallbackPct,
        not_credible_pct: 100 - fallbackPct,
      },
    ];
  }, [crediblePct, dataPoints, totalCredits]);

  const gradientId = `hero-momentum-fill-${roundId}`;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[240px] sm:h-[300px]">
      <div className="absolute inset-0 opacity-90 [mask-image:linear-gradient(to_top,black_40%,transparent)]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.42} />
                <stop offset="55%" stopColor="#14B8A6" stopOpacity={0.14} />
                <stop offset="100%" stopColor="#14B8A6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="credible_pct"
              stroke="#14B8A6"
              strokeWidth={3}
              fill={`url(#${gradientId})`}
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#171311] via-[#171311]/85 to-transparent" />
    </div>
  );
}

function HotArticleSparkline({ roundId }: { roundId: string }) {
  const { dataPoints } = useRoundStream(roundId);
  return <MiniSparkline data={dataPoints} width={50} height={16} />;
}

export default function HomePage() {
  const { user } = useUser();
  const { data: articles = [], isLoading: articlesLoading } = useArticles();
  const { data: activeRounds = [] } = useActiveRounds();
  const { data: settledRounds = [] } = useSettledRounds();
  const { data: sources = [] } = useSources();

  const articleMap = useMemo(
    () => new Map(articles.map((a) => [a.article_id, a])),
    [articles]
  );

  // Rounds with their articles resolved
  const roundsWithArticles = useMemo(
    () =>
      activeRounds
        .map((r) => ({ round: r, article: articleMap.get(r.article_id) }))
        .filter((x): x is { round: typeof x.round; article: NonNullable<typeof x.article> } => !!x.article),
    [activeRounds, articleMap]
  );

  // Hero: first active round
  const [heroIdx, setHeroIdx] = useState(0);
  const hero = roundsWithArticles[heroIdx] ?? null;

  // Hot articles sidebar: top rounds by credits staked
  const hotArticles = useMemo(
    () =>
      [...roundsWithArticles]
        .sort((a, b) => b.round.total_credits_staked - a.round.total_credits_staked)
        .slice(0, 3),
    [roundsWithArticles]
  );

  // Hot publishers
  const hotPublishers = useMemo(() => {
    const sourceList = sources as SourceLeaderboardItem[];
    if (sourceList.length === 0) return [];

    return sourceList
      .filter((s) => s.total_rounds > 0)
      .sort((a, b) => b.total_rounds - a.total_rounds)
      .slice(0, 4)
      .map((s) => ({
        ...s,
        credPct:
          s.community_credibility_pct != null
            ? Math.round(s.community_credibility_pct)
            : s.total_rounds > 0
            ? Math.round((s.correctly_voted_rounds / s.total_rounds) * 100)
            : null,
      }));
  }, [sources]);

  // Feed grouped by user topics
  const feedGroups = useMemo(() => {
    const topics = user.topics.length > 0 ? user.topics : (["news", "technology", "politics"] as Topic[]);
    return topics
      .map((topic) => ({
        topic,
        items: roundsWithArticles.filter((x) => x.article.topic === topic),
      }))
      .filter((g) => g.items.length > 0);
  }, [roundsWithArticles, user.topics]);

  // Swipe handling for hero
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  }, []);
  const handleTouchEnd = useCallback(() => {
    const diff = touchStartX.current - touchEndX.current;
    if (Math.abs(diff) > 50) {
      if (diff > 0 && heroIdx < roundsWithArticles.length - 1) setHeroIdx((i) => i + 1);
      else if (diff < 0 && heroIdx > 0) setHeroIdx((i) => i - 1);
    }
  }, [heroIdx, roundsWithArticles.length]);
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  }, []);

  if (articlesLoading) {
    return (
      <div className="min-h-dvh bg-[#FAFAF9]">
        <div className="mx-auto max-w-6xl px-4 py-6 space-y-4">
          <div className="h-72 rounded-2xl bg-white border border-[#E7E5E4] animate-pulse" />
          <div className="grid sm:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 rounded-xl bg-white border border-[#E7E5E4] animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const heroTotal = hero ? hero.round.tallies.credible + hero.round.tallies.not_credible : 0;
  const heroCredPct = hero && heroTotal > 0 ? Math.round((hero.round.tallies.credible / heroTotal) * 100) : 50;

  return (
    <div className="min-h-dvh bg-[#FAFAF9]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 space-y-6">

        {/* ═══════════════ TOP SECTION: Hero + Sidebar ═══════════════ */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5">

          {/* ── Hero Banner ── */}
          {hero ? (
            <div
              className="relative min-h-[440px] rounded-2xl overflow-hidden border border-[#E7E5E4] bg-gradient-to-br from-[#2C1810] via-[#1C1410] to-[#1A1612] sm:min-h-[500px]"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(194,114,74,0.18),transparent_42%)]" />
              <HeroMomentumChart
                roundId={hero.round.round_id}
                crediblePct={heroCredPct}
                totalCredits={hero.round.total_credits_staked}
              />

              {/* Top bar */}
              <div className="relative z-10">
                <HeroTopBar roundId={hero.round.round_id} closesAt={hero.round.closes_at} />
              </div>

              {/* Content */}
              <div className="relative z-10 flex min-h-[calc(440px-57px)] flex-col px-5 py-5 sm:min-h-[calc(500px-57px)]">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-[#C2724A]/20 text-[10px] font-bold text-[#C2724A] uppercase tracking-wider">
                      {hero.article.topic}
                    </span>
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-semibold text-white/70">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                      LIVE
                    </span>
                  </div>

                  <h1 className="max-w-4xl text-xl sm:text-2xl font-bold leading-tight text-white tracking-tight">
                    {hero.article.headline}
                  </h1>

                  {hero.article.article_text && (
                    <p className="max-w-5xl text-sm text-white/50 leading-relaxed line-clamp-2">
                      {hero.article.article_text}
                    </p>
                  )}

                  {/* Stats row */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/40">
                    <span className="flex items-center gap-1">
                      <TrendingUp className="h-3 w-3" />
                      {hero.round.total_credits_staked.toLocaleString()} credits staked
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-white/25">
                      Market Momentum
                    </span>
                  </div>
                </div>

                <div className="mt-auto space-y-4 pt-24 sm:pt-28">
                  {/* Community vote bar */}
                  <div className="space-y-2">
                    <p className="font-mono text-[10px] font-medium tracking-widest text-white/30 uppercase">
                      Community Vote
                    </p>
                    <div className="flex rounded-lg overflow-hidden h-8 backdrop-blur-[2px]">
                      <div
                        className="flex items-center justify-center bg-[#0D9488] transition-all"
                        style={{ width: `${Math.max(heroCredPct, 8)}%` }}
                      >
                        <span className="text-[11px] font-bold text-white">
                          {heroCredPct}% Credible
                        </span>
                      </div>
                      <div
                        className="flex items-center justify-center bg-white/10 flex-1 transition-all"
                      >
                        <span className="text-[11px] font-bold text-white/60">
                          {100 - heroCredPct}% Not Credible
                        </span>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/article/${hero.article.article_id}`}
                    className="inline-flex w-fit items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2724A] hover:bg-[#A85D3A] text-white text-sm font-bold transition-colors"
                  >
                    Read & Vote
                    <ChevronRight className="h-4 w-4" />
                  </Link>

                  {/* Dot indicators */}
                  {roundsWithArticles.length > 1 && (
                    <div className="flex items-center gap-1.5 pt-1">
                      {roundsWithArticles.slice(0, 5).map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setHeroIdx(i)}
                          className={cn(
                            "h-1 rounded-full transition-all",
                            i === heroIdx ? "w-5 bg-[#C2724A]" : "w-1.5 bg-white/20"
                          )}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <PreviousRoundsPanel settledRounds={settledRounds} articleMap={articleMap} />
          )}

          {/* ── Right Sidebar ── */}
          <div className="flex flex-col gap-4">
            {/* Hot Articles */}
            <div className="rounded-xl border border-[#E7E5E4] bg-white overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E7E5E4] bg-[#FAFAF9]">
                <h2 className="text-xs font-bold text-[#292524] flex items-center gap-1.5 uppercase tracking-wider">
                  <Flame className="h-3.5 w-3.5 text-[#C2724A]" />
                  Hot Articles
                </h2>
                <Link href="/articles" className="text-[10px] font-medium text-[#C2724A] hover:underline flex items-center gap-0.5">
                  See all <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="divide-y divide-[#F5F5F4]">
                {hotArticles.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#A8A29E]">
                    No active articles
                  </div>
                ) : (
                  hotArticles.map(({ round, article }) => {
                    const timeLeft = getTimeLeftStr(round.closes_at);

                    return (
                      <Link
                        key={round.round_id}
                        href={`/article/${article.article_id}`}
                        className="block px-4 py-3 hover:bg-[#FAFAF9] transition-colors"
                      >
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-[#C2724A]/10 text-[#C2724A]">
                            {article.topic}
                          </span>
                          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-[#0D9488]/10 text-[#0D9488]">
                            <span className="w-1 h-1 rounded-full bg-[#0D9488]" />
                            OPEN
                          </span>
                          <span className="ml-auto text-[10px] text-[#A8A29E]">
                            {timeLeft}
                          </span>
                        </div>
                        <p className="text-[13px] font-semibold text-[#292524] leading-snug line-clamp-2 mb-1.5">
                          {article.headline}
                        </p>
                        <div className="flex items-center gap-2 text-[10px] text-[#A8A29E]">
                          <span className="flex items-center gap-1">
                            <Coins className="h-2.5 w-2.5 text-[#B8935A]" />
                            {round.total_credits_staked.toLocaleString()} credits
                          </span>
                          <HotArticleSparkline roundId={round.round_id} />
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>

            {/* Hot Publishers */}
            <div className="rounded-xl border border-[#E7E5E4] bg-white overflow-hidden flex-1 flex flex-col">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E7E5E4] bg-[#FAFAF9]">
                <h2 className="text-xs font-bold text-[#292524] flex items-center gap-1.5 uppercase tracking-wider">
                  <Globe className="h-3.5 w-3.5 text-[#0D9488]" />
                  Hot Publishers
                </h2>
                <Link href="/source-map" className="text-[10px] font-medium text-[#C2724A] hover:underline flex items-center gap-0.5">
                  Customize <ChevronRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="divide-y divide-[#F5F5F4] flex-1">
                {hotPublishers.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#A8A29E]">
                    No publishers with rounds yet
                  </div>
                ) : (
                  hotPublishers.map((pub) => (
                    <div
                      key={pub.source_id}
                      className="flex items-center gap-3 px-4 py-2.5"
                    >
                      {/* Avatar */}
                      <div className="w-8 h-8 rounded-lg bg-[#F5F5F4] flex items-center justify-center text-[11px] font-bold text-[#78716C] shrink-0">
                        {pub.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-semibold text-[#292524] truncate">
                          {pub.name}
                        </p>
                        <p className="text-[10px] text-[#A8A29E]">
                          {pub.total_rounds} rounds
                        </p>
                      </div>
                      {pub.credPct != null && (
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md text-[10px] font-bold",
                            pub.credPct >= 70
                              ? "bg-[#0D9488]/15 text-[#0D9488]"
                              : pub.credPct >= 40
                              ? "bg-[#B8935A]/15 text-[#B8935A]"
                              : "bg-[#C2724A]/15 text-[#C2724A]"
                          )}
                        >
                          {pub.credPct}%
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ═══════════════ FOR YOU SECTION ═══════════════ */}
        {feedGroups.length > 0 && (
          <section className="space-y-5">
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm font-bold text-[#78716C] uppercase tracking-widest">
                For You
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-[#C2724A]/10 text-[9px] font-bold text-[#C2724A] uppercase tracking-wider">
                Personalised
              </span>
            </div>

            {feedGroups.map(({ topic, items }) => (
              <div key={topic} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#292524]">
                    {TOPIC_LABELS[topic as keyof typeof TOPIC_LABELS] ?? topic}
                  </h3>
                  <Link
                    href={`/articles?t=${topic}`}
                    className="text-[11px] font-medium text-[#C2724A] hover:underline flex items-center gap-0.5"
                  >
                    See all <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {items.slice(0, 4).map(({ round, article }) => (
                    <FeedCard
                      key={round.round_id}
                      article={article}
                      round={round}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {/* ═══════════════ ALL ARTICLES FALLBACK ═══════════════ */}
        {feedGroups.length === 0 && articles.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-[#78716C] uppercase tracking-widest">
              Latest Articles
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {articles.slice(0, 8).map((article) => (
                <Link
                  key={article.article_id}
                  href={`/article/${article.article_id}`}
                  className="flex items-start gap-3 rounded-xl border border-[#E7E5E4] bg-white px-4 py-3.5 hover:bg-[#FAFAF9] transition-colors"
                >
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <TopicChip topic={article.topic} />
                    <p className="text-[13px] font-semibold text-[#292524] leading-snug line-clamp-2">
                      {article.headline}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#D6D3D1] shrink-0 mt-1" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

/* ── Previous Rounds Panel (shown when no active rounds) ── */

function PreviousRoundsPanel({
  settledRounds,
  articleMap,
}: {
  settledRounds: {
    round_id: string;
    article_id: string;
    result: string | null;
    total_credits_staked: number;
    credible_credits: number;
    not_credible_credits: number;
    tallies: { credible: number; not_credible: number };
  }[];
  articleMap: Map<string, { article_id: string; headline: string; topic: string }>;
}) {
  if (settledRounds.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-12 text-center">
        <p className="text-sm text-[#78716C]">No active staking window right now. Check back soon!</p>
      </div>
    );
  }

  const recent = settledRounds.slice(0, 5);
  const totalCreditsStaked = settledRounds.reduce((s, r) => s + r.total_credits_staked, 0);
  const credibleWins = settledRounds.filter((r) => r.result === "credible").length;
  const notCredibleWins = settledRounds.length - credibleWins;
  const credibleWinPct = settledRounds.length > 0 ? Math.round((credibleWins / settledRounds.length) * 100) : 0;

  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-white overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#C2724A]" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#78716C]">
            Previous Rounds
          </span>
        </div>
        <Link
          href="/results"
          className="text-[10px] font-medium text-[#C2724A] hover:underline flex items-center gap-0.5"
        >
          View all <ChevronRight className="h-3 w-3" />
        </Link>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-px bg-[#E7E5E4]">
        <div className="bg-white px-4 py-3.5 text-center">
          <p className="font-credit text-[10px] text-[#A8A29E] mb-0.5">Rounds Settled</p>
          <p className="font-credit text-xl font-bold text-[#292524]">{settledRounds.length}</p>
        </div>
        <div className="bg-white px-4 py-3.5 text-center">
          <p className="font-credit text-[10px] text-[#A8A29E] mb-0.5">Total Staked</p>
          <p className="font-credit text-xl font-bold text-[#292524]">{totalCreditsStaked.toLocaleString()}</p>
        </div>
        <div className="bg-white px-4 py-3.5 text-center">
          <p className="font-credit text-[10px] text-[#A8A29E] mb-0.5">Credible Rate</p>
          <p className="font-credit text-xl font-bold text-[#0D9488]">{credibleWinPct}%</p>
        </div>
      </div>

      {/* Outcome distribution bar */}
      <div className="px-5 py-3 border-t border-[#E7E5E4]">
        <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E] uppercase mb-2">
          Outcome Distribution
        </p>
        <div className="flex rounded-lg overflow-hidden h-7">
          {credibleWins > 0 && (
            <div
              className="flex items-center justify-center bg-[#0D9488] transition-all"
              style={{ width: `${credibleWinPct}%` }}
            >
              {credibleWinPct >= 15 && (
                <span className="text-[10px] font-bold text-white">{credibleWins} Credible</span>
              )}
            </div>
          )}
          {notCredibleWins > 0 && (
            <div
              className="flex items-center justify-center bg-[#C2724A] flex-1 transition-all"
            >
              {(100 - credibleWinPct) >= 15 && (
                <span className="text-[10px] font-bold text-white">{notCredibleWins} Not Credible</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Recent settled rounds list */}
      <div className="border-t border-[#E7E5E4]">
        <div className="px-5 py-2.5 bg-[#FAFAF9]">
          <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E] uppercase">
            Recent Results
          </p>
        </div>
        <div className="divide-y divide-[#F5F5F4]">
          {recent.map((rnd) => {
            const article = articleMap.get(rnd.article_id);
            const total = rnd.tallies.credible + rnd.tallies.not_credible;
            const credPct = total > 0 ? Math.round((rnd.tallies.credible / total) * 100) : 50;
            const isCredible = rnd.result === "credible";

            return (
              <Link
                key={rnd.round_id}
                href={article ? `/article/${article.article_id}` : "/results"}
                className="flex items-center gap-3 px-5 py-3 hover:bg-[#FAFAF9] transition-colors"
              >
                {/* Result icon */}
                <div className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                  isCredible ? "bg-[#0D9488]/10" : "bg-[#C2724A]/10"
                )}>
                  {isCredible ? (
                    <CheckCircle2 className="h-4 w-4 text-[#0D9488]" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[#C2724A]" />
                  )}
                </div>

                {/* Article info */}
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold text-[#292524] leading-snug line-clamp-1">
                    {article?.headline ?? `Round #${rnd.round_id.slice(0, 6)}`}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={cn(
                      "text-[10px] font-semibold",
                      isCredible ? "text-[#0D9488]" : "text-[#C2724A]"
                    )}>
                      {isCredible ? "Credible" : "Not Credible"}
                    </span>
                    <span className="text-[10px] text-[#A8A29E]">
                      {rnd.total_credits_staked.toLocaleString()} credits
                    </span>
                  </div>
                </div>

                {/* Vote split mini bar */}
                <div className="w-16 shrink-0">
                  <div className="flex rounded-full overflow-hidden h-1.5">
                    <div className="bg-[#0D9488]" style={{ width: `${credPct}%` }} />
                    <div className="bg-[#C2724A] flex-1" />
                  </div>
                  <p className="text-[9px] text-[#A8A29E] text-center mt-0.5">{credPct}–{100 - credPct}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ── Feed Card ── */

function FeedCard({
  article,
  round,
}: {
  article: { article_id: string; headline: string; topic: Topic };
  round: {
    round_id: string;
    closes_at: string;
    total_credits_staked: number;
    status: string;
    tallies: { credible: number; not_credible: number };
  };
}) {
  const total = round.tallies.credible + round.tallies.not_credible;
  const credPct = total > 0 ? Math.round((round.tallies.credible / total) * 100) : 50;
  const timeLeft = getTimeLeftStr(round.closes_at);

  return (
    <Link
      href={`/article/${article.article_id}`}
      className="rounded-xl border border-[#E7E5E4] bg-white hover:border-[#D6D3D1] hover:shadow-sm transition-all overflow-hidden"
    >
      <div className="px-4 py-3.5 space-y-2.5">
        {/* Top badges */}
        <div className="flex items-center gap-2">
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-[#C2724A]/10 text-[#C2724A]">
            {article.topic}
          </span>
          {round.status === "open" && (
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-[#0D9488]/10 text-[#0D9488]">
              <span className="w-1 h-1 rounded-full bg-[#0D9488]" />
              LIVE
            </span>
          )}
          <span className="ml-auto flex items-center gap-1 text-[10px] text-[#A8A29E]">
            <Clock className="h-2.5 w-2.5" />
            {timeLeft}
          </span>
        </div>

        {/* Headline */}
        <p className="text-[13px] font-semibold text-[#292524] leading-snug line-clamp-2">
          {article.headline}
        </p>

        {/* Credits */}
        <div className="flex items-center justify-between text-[10px] text-[#A8A29E]">
          <span className="flex items-center gap-1">
            <Coins className="h-2.5 w-2.5 text-[#B8935A]" />
            {round.total_credits_staked.toLocaleString()} credits
          </span>
        </div>
      </div>

      {/* Bottom odds bar */}
      <div className="flex h-1">
        <div className="bg-[#0D9488] transition-all" style={{ width: `${credPct}%` }} />
        <div className="bg-[#C2724A] flex-1 transition-all" />
      </div>
    </Link>
  );
}

/* ── Hero Top Bar (time-aware) ── */

function HeroTopBar({ roundId, closesAt }: { roundId: string; closesAt: string }) {
  const [expired, setExpired] = useState(() => new Date(closesAt).getTime() <= Date.now());

  useEffect(() => {
    if (expired) return;
    const interval = setInterval(() => {
      if (new Date(closesAt).getTime() <= Date.now()) {
        setExpired(true);
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [closesAt, expired]);

  if (expired) {
    return (
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-white/40 uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
            Staking Window Closing
          </span>
          <span className="text-[11px] text-white/40">
            Window #{roundId.slice(0, 6)}
          </span>
        </div>
        <span className="text-[11px] font-bold text-[#C2724A] uppercase tracking-wider">
          Settling…
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
      <div className="flex items-center gap-2.5">
        <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#0D9488] uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488] animate-pulse" />
          Staking Window Active
        </span>
        <span className="text-[11px] text-white/40">
          Window #{roundId.slice(0, 6)}
        </span>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-white/50">
        <span>CLOSES IN</span>
        <CountdownTimer closesAt={closesAt} className="font-mono text-lg font-bold text-[#C2724A]" />
      </div>
    </div>
  );
}

/* ── Helpers ── */

function getTimeLeftStr(closesAt: string): string {
  const diff = new Date(closesAt).getTime() - Date.now();
  if (diff <= 0) return "Settling…";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (h > 0) return `${h}h ${m}m left`;
  if (m > 0) return `${m}m left`;
  return "< 1m left";
}
