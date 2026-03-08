"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useUser } from "@/lib/user-context";
import {
  useUserStats,
  useTransactions,
  useArticles,
  useActiveRounds,
} from "@/lib/queries";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { useRouter } from "next/navigation";
import { LogOut, LogIn, Clock, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";

const BalanceLineChart = dynamic(
  () => import("@/components/charts/balance-line-chart").then((m) => ({ default: m.BalanceLineChart })),
  { ssr: false }
);
const WinLossDonut = dynamic(
  () => import("@/components/charts/win-loss-donut").then((m) => ({ default: m.WinLossDonut })),
  { ssr: false }
);
const StakesBarChart = dynamic(
  () => import("@/components/charts/stakes-bar-chart").then((m) => ({ default: m.StakesBarChart })),
  { ssr: false }
);

type Tab = "active" | "history" | "analytics";

export default function ProfilePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("active");
  const { user, logout } = useUser();

  const { data: userStats } = useUserStats();
  const { data: transactions = [] } = useTransactions();
  const { data: articles = [] } = useArticles();
  const { data: activeRounds = [] } = useActiveRounds();

  // Derive stats
  const stats = useMemo(() => {
    if (userStats) {
      return {
        winRate: userStats.win_rate ?? 0,
        totalBets: userStats.total_bets ?? 0,
        totalWon: userStats.total_won ?? 0,
        totalLost: userStats.total_lost ?? 0,
        avgBet: userStats.avg_bet ?? 0,
        bestPayout: userStats.best_payout ?? 0,
        windowsParticipated: userStats.windows_participated ?? 0,
      };
    }
    const stakes = transactions.filter((t: any) => t.reason === "STAKE");
    const wins = transactions.filter((t: any) => t.reason === "WIN");
    const losses = transactions.filter((t: any) => t.reason === "LOSE");
    const totalStaked = stakes.reduce(
      (s: number, t: any) => s + Math.abs(t.amount),
      0
    );
    const totalWon = wins.reduce((s: number, t: any) => s + t.amount, 0);
    const totalLost = losses.reduce(
      (s: number, t: any) => s + Math.abs(t.amount),
      0
    );
    const totalBets = stakes.length;
    const winCount = wins.length;
    const uniqueRounds = new Set(stakes.map((t: any) => t.round_id)).size;
    const bestPayout =
      wins.length > 0 ? Math.max(...wins.map((t: any) => t.amount)) : 0;
    return {
      winRate: totalBets > 0 ? Math.round((winCount / totalBets) * 100) : 0,
      totalBets,
      totalWon,
      totalLost,
      avgBet: totalBets > 0 ? Math.round(totalStaked / totalBets) : 0,
      bestPayout,
      windowsParticipated: uniqueRounds,
    };
  }, [userStats, transactions]);

  // Build article map
  const articleMap = useMemo(
    () => new Map(articles.map((a) => [a.article_id, a])),
    [articles]
  );

  // Build round map
  const roundMap = useMemo(
    () => new Map(activeRounds.map((r) => [r.round_id, r])),
    [activeRounds]
  );

  // Active stakes: STAKE transactions matching active rounds
  const activeStakes = useMemo(() => {
    const activeRoundIds = new Set(activeRounds.map((r) => r.round_id));
    const stakes = transactions.filter(
      (t: any) => t.reason === "STAKE" && activeRoundIds.has(t.round_id)
    );
    return stakes.map((t: any) => {
      const round = roundMap.get(t.round_id);
      const article = round ? articleMap.get(round.article_id) : null;
      const voteChoice = t.vote_choice ?? "credible";
      const creditsStaked = Math.abs(t.amount);
      const total = round?.total_credits_staked ?? 0;
      const myPool =
        voteChoice === "credible"
          ? (round?.credible_credits ?? 0)
          : (round?.not_credible_credits ?? 0);
      const otherPool = total - myPool;
      const potential =
        myPool > 0
          ? Math.round(creditsStaked + (creditsStaked / myPool) * otherPool)
          : creditsStaked;
      return {
        id: t.tx_id,
        headline:
          article?.headline ?? `Round ${t.round_id?.slice(0, 8) ?? "—"}`,
        topic: article?.topic ?? "news",
        creditsStaked,
        voteChoice,
        potential,
        round,
        status: round?.status ?? "open",
      };
    });
  }, [transactions, activeRounds, roundMap, articleMap]);

  // History: settled STAKE transactions
  const historyStakes = useMemo(() => {
    const activeRoundIds = new Set(activeRounds.map((r) => r.round_id));
    const stakes = transactions.filter(
      (t: any) => t.reason === "STAKE" && !activeRoundIds.has(t.round_id)
    );
    return stakes.slice(0, 20).map((t: any) => {
      const isWin = transactions.some(
        (w: any) => w.round_id === t.round_id && w.reason === "WIN"
      );
      const payout =
        transactions.find(
          (w: any) => w.round_id === t.round_id && w.reason === "WIN"
        )?.amount ?? 0;
      return {
        id: t.tx_id,
        headline: `Round ${t.round_id?.slice(0, 8) ?? "—"}`,
        creditsStaked: Math.abs(t.amount),
        isWin,
        payout,
        timeAgo: timeAgo(t.created_at),
      };
    });
  }, [transactions, activeRounds]);

  const memberSince = useMemo(() => {
    if (!user.userId) return "";
    if (transactions.length > 0) {
      const earliest = transactions[transactions.length - 1];
      if (earliest?.created_at) {
        const d = new Date(earliest.created_at);
        return d.toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        });
      }
    }
    return "Jan 2026";
  }, [transactions, user.userId]);

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      <div className="flex flex-col lg:flex-row gap-6 px-6 py-6 pb-24 max-w-6xl mx-auto">
        {/* ── Left Sidebar ── */}
        <div className="w-full lg:w-[300px] shrink-0 space-y-5">
          {/* Balance Card */}
          <div className="rounded-[20px] bg-gradient-to-br from-[#C2724A] via-[#B8935A] to-[#D4A574] p-6 shadow-[0_8px_24px_rgba(194,114,74,0.15)]">
            <p className="font-credit text-[10px] font-semibold tracking-[1.5px] text-white/70 uppercase">
              Current Balance
            </p>
            <p className="font-credit text-5xl font-bold text-white mt-2 tracking-tighter leading-none">
              {user.credits.toLocaleString()}
            </p>
            <p className="font-credit text-sm text-white/60 mt-1">credits</p>

            <div className="flex gap-6 mt-5 pt-4 border-t border-white/15">
              <div>
                <p className="font-credit text-lg font-bold text-[#4ADE80]">
                  +{stats.totalWon.toLocaleString()}
                </p>
                <p className="font-credit text-[10px] text-white/50">
                  Total won
                </p>
              </div>
              <div>
                <p className="font-credit text-lg font-bold text-[#FB7185]">
                  -{stats.totalLost.toLocaleString()}
                </p>
                <p className="font-credit text-[10px] text-white/50">
                  Total lost
                </p>
              </div>
              <div>
                <p className="font-credit text-lg font-bold text-white">
                  {stats.winRate}%
                </p>
                <p className="font-credit text-[10px] text-white/50">
                  Win rate
                </p>
              </div>
            </div>
          </div>

          {/* User Profile */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#C2724A] to-[#B8935A] flex items-center justify-center">
              <span className="text-sm font-bold text-white">
                {(user.username || "?").slice(0, 2).toUpperCase()}
              </span>
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#292524]">
                {user.username || "Guest"}
              </h2>
              <p className="font-credit text-[11px] text-[#A8A29E]">
                Member since {memberSince}
              </p>
            </div>
          </div>

          {/* Activity Stats */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-3">
            <p className="font-credit text-[10px] font-semibold tracking-[1.5px] text-[#A8A29E] uppercase">
              Activity
            </p>
            <div className="space-y-2.5">
              <ActivityRow
                label="Total stakes placed"
                value={stats.totalBets.toString()}
              />
              <ActivityRow
                label="Windows participated"
                value={stats.windowsParticipated.toString()}
              />
              <ActivityRow
                label="Avg. stake per window"
                value={stats.avgBet.toLocaleString()}
              />
              <ActivityRow
                label="Best payout"
                value={`+${stats.bestPayout.toLocaleString()}`}
                valueColor="text-[#0D9488]"
              />
            </div>
          </div>

          {/* Log in / Log out */}
          {user.isLoggedIn ? (
            <button
              onClick={() => {
                logout();
                router.push("/login");
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E7E5E4] bg-white px-4 py-3 text-sm font-semibold text-[#C2724A] hover:bg-[#C2724A]/5 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Log Out
            </button>
          ) : (
            <button
              onClick={() => router.push("/login")}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C2724A] px-4 py-3 text-sm font-bold text-white hover:bg-[#A85D3A] transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Log In
            </button>
          )}
        </div>

        {/* ── Right Main Area ── */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Tab Switcher + Active Count */}
          <div className="flex items-center justify-between">
            <div className="flex gap-1 p-1 rounded-xl bg-[#F1F1F1]">
              <button
                onClick={() => setActiveTab("active")}
                className={cn(
                  "px-4 py-2 rounded-lg text-[13px] font-medium transition-all",
                  activeTab === "active"
                    ? "bg-white text-[#292524] font-semibold shadow-[0_2px_4px_rgba(0,0,0,0.03)]"
                    : "text-[#A8A29E]"
                )}
              >
                Active Stakes
              </button>
              <button
                onClick={() => setActiveTab("history")}
                className={cn(
                  "px-4 py-2 rounded-lg text-[13px] font-medium transition-all",
                  activeTab === "history"
                    ? "bg-white text-[#292524] font-semibold shadow-[0_2px_4px_rgba(0,0,0,0.03)]"
                    : "text-[#A8A29E]"
                )}
              >
                History
              </button>
              <button
                onClick={() => setActiveTab("analytics")}
                className={cn(
                  "px-4 py-2 rounded-lg text-[13px] font-medium transition-all flex items-center gap-1",
                  activeTab === "analytics"
                    ? "bg-white text-[#292524] font-semibold shadow-[0_2px_4px_rgba(0,0,0,0.03)]"
                    : "text-[#A8A29E]"
                )}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Analytics
              </button>
            </div>

            {activeTab === "active" && activeStakes.length > 0 && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#0D9488]/30 text-[#0D9488] font-credit text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                {activeStakes.length} active
              </span>
            )}
          </div>

          {/* Active Stakes */}
          {activeTab === "active" && (
            <div className="space-y-4">
              {activeStakes.length === 0 ? (
                <div className="py-16 text-center text-[#A8A29E] text-sm">
                  No active stakes. Place a vote to get started!
                </div>
              ) : (
                activeStakes.map((stake: any) => (
                  <ActiveStakeCard key={stake.id} stake={stake} />
                ))
              )}
            </div>
          )}

          {/* History */}
          {activeTab === "history" && (
            <div className="space-y-3">
              {historyStakes.length === 0 ? (
                <div className="py-16 text-center text-[#A8A29E] text-sm">
                  No completed stakes yet.
                </div>
              ) : (
                historyStakes.map((bet: any) => (
                  <div
                    key={bet.id}
                    className="flex items-center gap-3 rounded-xl bg-white border border-[#E7E5E4] px-4 py-3.5"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#292524] truncate">
                        {bet.headline}
                      </p>
                      <span className="font-credit text-[10px] text-[#A8A29E]">
                        {bet.timeAgo}
                      </span>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="font-credit text-xs text-[#78716C]">
                        -{bet.creditsStaked} staked
                      </p>
                      <p
                        className={cn(
                          "font-credit text-sm font-bold",
                          bet.isWin ? "text-[#0D9488]" : "text-[#C2724A]"
                        )}
                      >
                        {bet.isWin ? `+${bet.payout}` : "Lost"}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Analytics */}
          {activeTab === "analytics" && (
            <div className="space-y-4">
              <BalanceLineChart transactions={transactions} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <WinLossDonut
                  totalWon={stats.totalWon}
                  totalLost={stats.totalLost}
                />
                <StakesBarChart transactions={transactions} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ActiveStakeCard({ stake }: { stake: any }) {
  const isCredible = stake.voteChoice === "credible";
  const borderColor = isCredible ? "border-[#0D9488]" : "border-[#C2724A]";
  const accentColor = isCredible ? "#0D9488" : "#C2724A";

  return (
    <div className="rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_4px_16px_rgba(41,37,36,0.03)]">
      <div className="flex items-start justify-between gap-4">
        {/* Left content */}
        <div className="flex-1 min-w-0 space-y-3">
          {/* Topic + Status badges */}
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[10px] font-bold tracking-wider text-[#C2724A] uppercase">
              {stake.topic}
            </span>
            {stake.status === "open" && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#0D9488]/30 font-credit text-[10px] font-semibold text-[#0D9488]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
                LIVE
              </span>
            )}
            {stake.round && (
              <span className="font-credit text-[11px] text-[#A8A29E] ml-auto flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <CountdownTimer closesAt={stake.round.closes_at} />
                {" left"}
              </span>
            )}
          </div>

          {/* Headline */}
          <h3 className="text-[15px] font-bold text-[#292524] leading-snug">
            {stake.headline}
          </h3>

          {/* Progress bar */}
          <div className="w-full h-1 rounded-full bg-[#E7E5E4] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: stake.round
                  ? `${Math.max(
                      5,
                      Math.min(
                        95,
                        (stake.round.credible_credits /
                          Math.max(1, stake.round.total_credits_staked)) *
                          100
                      )
                    )}%`
                  : "50%",
                backgroundColor: accentColor,
              }}
            />
          </div>
        </div>

        {/* Right: Credits staked */}
        <div className="shrink-0 text-right space-y-1">
          <div
            className={cn(
              "inline-block rounded-xl border px-3.5 py-2",
              borderColor
            )}
          >
            <p
              className="font-credit text-lg font-bold leading-tight"
              style={{ color: accentColor }}
            >
              {stake.creditsStaked.toLocaleString()} credits
            </p>
            <p
              className="font-credit text-[10px] font-medium"
              style={{ color: accentColor }}
            >
              &rarr; {isCredible ? "Credible" : "Not Credible"}
            </p>
          </div>
          <p className="font-credit text-[11px] text-[#A8A29E]">
            Potential: +{stake.potential.toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
}

function ActivityRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[13px] text-[#78716C]">{label}</span>
      <span
        className={cn(
          "font-credit text-[13px] font-bold",
          valueColor ?? "text-[#292524]"
        )}
      >
        {value}
      </span>
    </div>
  );
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
