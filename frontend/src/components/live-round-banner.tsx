"use client";

import { useSyncExternalStore, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Coins,
  Flame,
  MessageSquare,
  TrendingUp,
} from "lucide-react";
import { useActivityFeed } from "@/hooks/use-activity-stream";
import { useActiveRounds, useArticles } from "@/lib/queries";
import { useUser } from "@/lib/user-context";
import type { ActivityEvent } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

const HIDDEN_ROUTES = ["/login", "/onboarding"];
const MOMENTUM_WINDOW_MS = 10 * 60 * 1000;

let currentTime = 0;
let clockInterval: ReturnType<typeof setInterval> | null = null;
const clockListeners = new Set<() => void>();

function emitClockChange() {
  for (const listener of clockListeners) {
    listener();
  }
}

function subscribeClock(listener: () => void) {
  clockListeners.add(listener);

  if (typeof window !== "undefined" && clockInterval === null) {
    currentTime = Date.now();
    clockInterval = window.setInterval(() => {
      currentTime = Date.now();
      emitClockChange();
    }, 1000);
  }

  emitClockChange();

  return () => {
    clockListeners.delete(listener);

    if (clockListeners.size === 0 && clockInterval !== null) {
      window.clearInterval(clockInterval);
      clockInterval = null;
    }
  };
}

function getClockSnapshot() {
  return currentTime;
}

function getActivityTimestamp(event: ActivityEvent) {
  return event.type === "vote" ? event.voted_at : event.created_at;
}

function useClock() {
  return useSyncExternalStore(subscribeClock, getClockSnapshot, () => 0);
}

function formatRelativeTime(dateStr: string, now: number) {
  const diff = now - new Date(dateStr).getTime();
  const seconds = Math.max(0, Math.floor(diff / 1000));

  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  return `${Math.floor(hours / 24)}d ago`;
}

function formatTimeRemaining(dateStr: string, now: number) {
  const diff = Math.max(0, new Date(dateStr).getTime() - now);
  const totalMinutes = Math.floor(diff / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) return `${hours}h ${minutes}m left`;
  if (minutes > 0) return `${minutes}m left`;
  return "closing now";
}

function getCountdown(closesAt: string | null, now: number) {
  if (!closesAt) return null;

  const diff = Math.max(0, new Date(closesAt).getTime() - now);

  return {
    h: Math.floor(diff / 3_600_000),
    m: Math.floor((diff % 3_600_000) / 60_000),
    s: Math.floor((diff % 60_000) / 1000),
    expired: diff === 0,
    diff,
  };
}

export function LiveRoundBanner() {
  const router = useRouter();
  const pathname = usePathname();
  const now = useClock();
  const { user, isReady } = useUser();
  const { data: activeRounds = [] } = useActiveRounds();
  const { data: articles = [] } = useArticles();
  const activityFeed = useActivityFeed(120);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const sortedRounds = [...activeRounds].sort(
    (a, b) =>
      new Date(a.closes_at).getTime() - new Date(b.closes_at).getTime()
  );
  const soonestRound = sortedRounds[0];
  const countdown = getCountdown(soonestRound?.closes_at ?? null, now);
  const activeArticleIds = new Set(activeRounds.map((round) => round.article_id));
  const roundsByArticle = new Map(
    activeRounds.map((round) => [round.article_id, round])
  );
  const articleTitles = new Map(
    articles.map((article) => [article.article_id, article.headline])
  );
  const timelineEvents = activityFeed.filter((event) => {
    if (!activeArticleIds.has(event.article_id)) return false;

    const round = roundsByArticle.get(event.article_id);
    if (!round) return false;

    return (
      new Date(getActivityTimestamp(event)).getTime() >=
      new Date(round.opens_at).getTime()
    );
  });
  const voteEvents = timelineEvents.filter((event) => event.type === "vote");

  if (!isReady || !user.isLoggedIn) return null;
  if (HIDDEN_ROUTES.some((route) => pathname.startsWith(route))) return null;
  if (activeRounds.length === 0) return null;
  if (countdown?.expired && activeRounds.length <= 1) return null;

  const totalStaked = activeRounds.reduce(
    (sum, round) => sum + round.total_credits_staked,
    0
  );
  const totalCredible = activeRounds.reduce(
    (sum, round) => sum + round.credible_credits,
    0
  );
  const totalNotCredible = activeRounds.reduce(
    (sum, round) => sum + round.not_credible_credits,
    0
  );

  const isUrgent = countdown ? countdown.diff < 60_000 : false;
  const isWarning = countdown ? countdown.diff < 300_000 : false;
  const marketMomentum = activeRounds
    .map((round) => {
      const recentVotes = voteEvents.filter(
        (event) =>
          event.article_id === round.article_id &&
          now - new Date(event.voted_at).getTime() <= MOMENTUM_WINDOW_MS
      );
      const netFlow = recentVotes.reduce(
        (sum, event) =>
          sum +
          (event.vote_choice === "credible"
            ? event.credits_staked
            : -event.credits_staked),
        0
      );
      const flowVolume = recentVotes.reduce(
        (sum, event) => sum + event.credits_staked,
        0
      );
      const crediblePct =
        round.total_credits_staked > 0
          ? Math.round((round.credible_credits / round.total_credits_staked) * 100)
          : 50;

      let label = "Balanced market";
      let accent = "text-[#78716C]";

      if (netFlow > 0) {
        label = netFlow >= 100 ? "Credible surging" : "Credible leaning";
        accent = "text-[#0D9488]";
      } else if (netFlow < 0) {
        label = netFlow <= -100 ? "Not credible surging" : "Not credible leaning";
        accent = "text-[#C2724A]";
      } else if (flowVolume === 0) {
        label = "Quiet market";
      }

      return {
        round,
        headline: articleTitles.get(round.article_id) ?? "Live article market",
        crediblePct,
        netFlow,
        flowVolume,
        label,
        accent,
      };
    })
    .sort((a, b) => Math.abs(b.netFlow) - Math.abs(a.netFlow));

  const recentVoteFlow = voteEvents.reduce(
    (sum, event) =>
      sum +
      (event.vote_choice === "credible"
        ? event.credits_staked
        : -event.credits_staked),
    0
  );
  const recentCommentCount = timelineEvents.filter(
    (event) => event.type === "comment"
  ).length;
  const overallCrediblePct =
    totalStaked > 0 ? Math.round((totalCredible / totalStaked) * 100) : 50;

  return (
    <Dialog open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
      <div className="border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <div className="mx-auto max-w-7xl px-6 py-3">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className={cn(
              "w-full rounded-xl border px-4 py-3 text-left transition-colors",
              isUrgent
                ? "border-[#DC2626]/40 bg-[#DC2626]/5 hover:bg-[#DC2626]/8"
                : isWarning
                  ? "border-[#F59E0B]/40 bg-[#F59E0B]/5 hover:bg-[#F59E0B]/8"
                  : "border-[#0D9488]/30 bg-[#0D9488]/5 hover:bg-[#0D9488]/8"
            )}
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span
                      className={cn(
                        "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
                        isUrgent ? "bg-[#DC2626]" : "bg-[#0D9488]"
                      )}
                    />
                    <span
                      className={cn(
                        "relative inline-flex h-2 w-2 rounded-full",
                        isUrgent ? "bg-[#DC2626]" : "bg-[#0D9488]"
                      )}
                    />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#292524]">
                    {activeRounds.length === 1
                      ? "Staking Round Live"
                      : `${activeRounds.length} Rounds Live`}
                  </span>
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#78716C]">
                    Open market drawer
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="flex items-center gap-1.5">
                    <Coins className="h-3 w-3 text-[#C2724A]" />
                    <span className="text-xs font-bold text-[#292524]">
                      {totalStaked.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-[#A8A29E]">staked</span>
                  </div>
                  <div className="hidden h-3 w-px bg-[#E7E5E4] sm:block" />
                  <div className="flex items-center gap-1.5">
                    <TrendingUp className="h-3 w-3 text-[#0D9488]" />
                    <span className="text-[10px] font-semibold text-[#0D9488]">
                      {totalCredible.toLocaleString()} credible
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <TrendingUp className="h-3 w-3 rotate-180 text-[#C2724A]" />
                    <span className="text-[10px] font-semibold text-[#C2724A]">
                      {totalNotCredible.toLocaleString()} not
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#78716C]">
                    <Activity className="h-3 w-3" />
                    <span className="text-[10px] font-semibold">
                      {timelineEvents.length} live events
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 lg:min-w-[260px] lg:justify-end">
                {countdown && !countdown.expired ? (
                  <div className="flex items-center gap-1.5">
                    <Clock
                      className={cn(
                        "h-3 w-3",
                        isUrgent
                          ? "text-[#DC2626]"
                          : isWarning
                            ? "text-[#F59E0B]"
                            : "text-[#0D9488]"
                      )}
                    />
                    <span
                      className={cn(
                        "font-mono text-sm font-bold tabular-nums",
                        isUrgent
                          ? "animate-pulse text-[#DC2626]"
                          : isWarning
                            ? "text-[#F59E0B]"
                            : "text-[#0D9488]"
                      )}
                    >
                      {String(countdown.h).padStart(2, "0")}:
                      {String(countdown.m).padStart(2, "0")}:
                      {String(countdown.s).padStart(2, "0")}
                    </span>
                    {activeRounds.length > 1 ? (
                      <span className="text-[9px] text-[#A8A29E]">
                        (soonest)
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex items-center gap-1 text-sm font-semibold text-[#292524]">
                  <span>Live round timeline</span>
                  <ChevronRight className="h-4 w-4" />
                </div>
              </div>
            </div>
          </button>
        </div>
      </div>

      <DialogContent className="inset-y-0 left-auto right-0 top-0 grid h-dvh max-h-dvh w-full max-w-[min(100vw,460px)] translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-none border-l border-[#E7E5E4] bg-[#FAFAF9] p-0 sm:max-w-[460px]">
        <DialogHeader className="shrink-0 border-b border-[#E7E5E4] bg-white px-5 py-4">
          <div className="flex min-w-0 items-start justify-between gap-3 pr-8">
            <div className="min-w-0 space-y-1">
              <DialogTitle className="font-headline text-lg font-bold text-[#292524]">
                Live market drawer
              </DialogTitle>
              <DialogDescription className="max-w-full text-sm text-[#78716C]">
                Real-time activity across the current rounds, plus momentum for every live article market.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="min-h-0 overflow-x-hidden">
          <div className="flex min-w-0 flex-col gap-5 overflow-x-hidden p-5">
            <section className="min-w-0 overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-[0_8px_24px_rgba(41,37,36,0.04)]">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#A8A29E]">
                    Overall Momentum
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-[#292524]">
                    {overallCrediblePct}% credible leaning
                  </h3>
                </div>
                <div
                  className={cn(
                    "max-w-full shrink-0 rounded-full px-3 py-1 text-xs font-semibold",
                    recentVoteFlow > 0
                      ? "bg-[#0D9488]/10 text-[#0D9488]"
                      : recentVoteFlow < 0
                        ? "bg-[#C2724A]/10 text-[#C2724A]"
                        : "bg-[#F5F5F4] text-[#78716C]"
                  )}
                >
                  {recentVoteFlow > 0
                    ? `+${recentVoteFlow} credible flow`
                    : recentVoteFlow < 0
                      ? `${recentVoteFlow} not-credible flow`
                      : "No directional edge"}
                </div>
              </div>

              <div className="mt-4 overflow-hidden rounded-full bg-[#F1F1F1]">
                <div
                  className="flex h-3 items-center justify-end bg-[#0D9488] pr-2 text-[9px] font-bold text-white transition-all"
                  style={{ width: `${overallCrediblePct}%` }}
                >
                  {overallCrediblePct >= 18 ? `${overallCrediblePct}%` : null}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2">
                <div className="min-w-0 rounded-xl bg-[#FAFAF9] px-3 py-2">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#A8A29E]">
                    Live rounds
                  </p>
                  <p className="mt-1 text-base font-bold text-[#292524]">
                    {activeRounds.length}
                  </p>
                </div>
                <div className="min-w-0 rounded-xl bg-[#FAFAF9] px-3 py-2">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#A8A29E]">
                    Events
                  </p>
                  <p className="mt-1 text-base font-bold text-[#292524]">
                    {timelineEvents.length}
                  </p>
                </div>
                <div className="min-w-0 rounded-xl bg-[#FAFAF9] px-3 py-2">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#A8A29E]">
                    Comments
                  </p>
                  <p className="mt-1 text-base font-bold text-[#292524]">
                    {recentCommentCount}
                  </p>
                </div>
              </div>
            </section>

            <section className="min-w-0 space-y-3">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#A8A29E]">
                    Market Momentum
                  </p>
                  <h3 className="mt-1 text-base font-bold text-[#292524]">
                    All live articles
                  </h3>
                </div>
                <div className="flex items-center gap-1 text-xs text-[#78716C]">
                  <Flame className="h-3.5 w-3.5" />
                  <span>Last 10 minutes</span>
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-3">
                {marketMomentum.map((market) => (
                  <button
                    key={market.round.round_id}
                    type="button"
                    onClick={() => {
                      setIsDrawerOpen(false);
                      router.push(`/article/${market.round.article_id}`);
                    }}
                    className="min-w-0 overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white p-4 text-left shadow-[0_8px_24px_rgba(41,37,36,0.04)] transition-transform hover:-translate-y-0.5"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#292524]">
                          {market.headline}
                        </p>
                        <p className={cn("mt-1 text-xs font-semibold", market.accent)}>
                          {market.label}
                        </p>
                      </div>
                      <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-[#A8A29E]" />
                    </div>

                    <div className="mt-3 overflow-hidden rounded-full bg-[#F1F1F1]">
                      <div
                        className="h-2 rounded-full bg-[#0D9488] transition-all"
                        style={{ width: `${market.crediblePct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex min-w-0 items-center justify-between gap-3 text-xs">
                      <span className="text-[#0D9488]">
                        {market.crediblePct}% credible
                      </span>
                      <span className="shrink-0 font-semibold text-[#292524]">
                        {market.round.total_credits_staked.toLocaleString()} staked
                      </span>
                    </div>

                    <div className="mt-2 flex min-w-0 items-center justify-between gap-3 text-[11px] text-[#78716C]">
                      <span className="min-w-0 truncate">
                        {market.flowVolume > 0
                          ? `${market.flowVolume.toLocaleString()} recent credits moved`
                          : "No fresh stake flow yet"}
                      </span>
                      <span className={cn("shrink-0", market.accent)}>
                        {market.netFlow > 0
                          ? `+${market.netFlow}`
                          : market.netFlow}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="min-w-0 space-y-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#A8A29E]">
                  Live Timeline
                </p>
                <h3 className="mt-1 text-base font-bold text-[#292524]">
                  Round activity in real time
                </h3>
              </div>

              {timelineEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#E7E5E4] bg-white px-4 py-8 text-center text-sm text-[#78716C]">
                  No live activity yet. New stakes and comments will appear here as they happen.
                </div>
              ) : (
                <div className="relative min-w-0 pl-4">
                  <div className="absolute bottom-0 left-1 top-1 w-px bg-[#E7E5E4]" />
                  <div className="flex min-w-0 flex-col gap-4">
                    {timelineEvents.map((event) => {
                      const timestamp = getActivityTimestamp(event);
                      const headline =
                        articleTitles.get(event.article_id) ?? "Live article market";
                      const round = roundsByArticle.get(event.article_id);
                      const isVote = event.type === "vote";

                      return (
                        <button
                          key={isVote ? event.vote_id : event.comment_id}
                          type="button"
                          onClick={() => {
                            setIsDrawerOpen(false);
                            router.push(
                              `/article/${event.article_id}`
                            );
                          }}
                          className="relative min-w-0 overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white p-4 text-left shadow-[0_8px_24px_rgba(41,37,36,0.04)] transition-transform hover:-translate-y-0.5"
                        >
                          <span
                            className={cn(
                              "absolute -left-[1.35rem] top-5 flex h-3 w-3 rounded-full border-2 border-[#FAFAF9]",
                              isVote
                                ? event.vote_choice === "credible"
                                  ? "bg-[#0D9488]"
                                  : "bg-[#C2724A]"
                                : "bg-[#4A7EC2]"
                            )}
                          />

                          <div className="flex min-w-0 items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-[#292524]">
                                  {event.username}
                                </span>
                                {event.is_bot && (
                                  <span className="inline-flex items-center rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-600">
                                    Bot
                                  </span>
                                )}
                                <span className="text-xs text-[#A8A29E]">
                                  {formatRelativeTime(timestamp, now)}
                                </span>
                              </div>
                              <p className="mt-1 text-sm text-[#78716C]">
                                {isVote ? (
                                  <>
                                    staked{" "}
                                    <span className="font-semibold text-[#292524]">
                                      {event.credits_staked.toLocaleString()} credits
                                    </span>{" "}
                                    on{" "}
                                    <span
                                      className={
                                        event.vote_choice === "credible"
                                          ? "font-semibold text-[#0D9488]"
                                          : "font-semibold text-[#C2724A]"
                                      }
                                    >
                                      {event.vote_choice === "credible"
                                        ? "credible"
                                        : "not credible"}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    commented on the market discussion
                                    <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-[#4A7EC2]/10 px-2 py-0.5 text-[10px] font-semibold text-[#4A7EC2]">
                                      <MessageSquare className="h-3 w-3" />
                                      Comment
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>

                            <div className="shrink-0 rounded-full bg-[#F5F5F4] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#78716C]">
                              {new Date(timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </div>

                          <div className="mt-3 min-w-0 rounded-xl bg-[#FAFAF9] px-3 py-2">
                            <p className="truncate text-xs font-semibold text-[#292524]">
                              {headline}
                            </p>
                            <div className="mt-1 flex min-w-0 items-center justify-between gap-3 text-[11px] text-[#78716C]">
                              <span className="min-w-0 truncate">
                                {round
                                  ? `${round.total_credits_staked.toLocaleString()} credits in pool`
                                  : "Live article"}
                              </span>
                              <span className="inline-flex shrink-0 items-center gap-1">
                                {round ? (
                                  <>
                                    <Clock className="h-3 w-3" />
                                    {formatTimeRemaining(round.closes_at, now)}
                                  </>
                                ) : null}
                              </span>
                            </div>
                            {!isVote && event.content ? (
                              <p className="mt-2 line-clamp-2 text-xs text-[#78716C]">
                                {event.content}
                              </p>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
