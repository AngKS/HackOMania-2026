"use client";

import { useState, useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  ResponsiveContainer,
} from "recharts";
import { useUser } from "@/lib/user-context";
import { useUserStats, useTransactions } from "@/lib/queries";
import { useRouter } from "next/navigation";
import {
  Coins,
  TrendingUp,
  TrendingDown,
  Target,
  Flame,
  Trophy,
  Award,
  BarChart3,
  Percent,
  Calculator,
  LogOut,
  LogIn,
} from "lucide-react";

type Tab = "stats" | "profit" | "history";

export default function PortfolioPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("stats");
  const [chartPeriod, setChartPeriod] = useState<"1W" | "1M" | "All">("1M");
  const { user, logout } = useUser();

  const { data: userStats } = useUserStats();
  const { data: transactions = [] } = useTransactions();

  // Derive stats from backend data or use defaults
  const stats = useMemo(() => {
    if (userStats) {
      return {
        winRate: userStats.win_rate ?? 0,
        totalBets: userStats.total_bets ?? 0,
        wins: userStats.wins ?? 0,
        losses: userStats.losses ?? 0,
        currentStreak: userStats.current_streak ?? 0,
        bestStreak: userStats.best_streak ?? 0,
        totalStaked: userStats.total_staked ?? 0,
        totalWon: userStats.total_won ?? 0,
        totalLost: userStats.total_lost ?? 0,
        netProfit: userStats.net_profit ?? 0,
        roi: userStats.roi ?? 0,
        avgBet: userStats.avg_bet ?? 0,
      };
    }
    // Derive from transactions if no stats endpoint
    const stakes = transactions.filter((t: any) => t.reason === "STAKE");
    const wins = transactions.filter((t: any) => t.reason === "WIN");
    const losses = transactions.filter((t: any) => t.reason === "LOSE");
    const totalStaked = stakes.reduce((s: number, t: any) => s + Math.abs(t.amount), 0);
    const totalWon = wins.reduce((s: number, t: any) => s + t.amount, 0);
    const totalLost = losses.reduce((s: number, t: any) => s + Math.abs(t.amount), 0);
    const totalBets = stakes.length;
    const winCount = wins.length;
    return {
      winRate: totalBets > 0 ? Math.round((winCount / totalBets) * 100) : 0,
      totalBets,
      wins: winCount,
      losses: losses.length,
      currentStreak: 0,
      bestStreak: 0,
      totalStaked,
      totalWon,
      totalLost,
      netProfit: totalWon - totalLost,
      roi: totalStaked > 0 ? Math.round(((totalWon - totalLost) / totalStaked) * 1000) / 10 : 0,
      avgBet: totalBets > 0 ? Math.round(totalStaked / totalBets) : 0,
    };
  }, [userStats, transactions]);

  const isPositiveProfit = stats.netProfit >= 0;

  // Build P&L chart from transactions
  const pnlData = useMemo(() => {
    if (transactions.length === 0) return [{ label: "Now", value: 0 }];
    let cumulative = 0;
    const points = transactions
      .filter((t: any) => t.reason === "WIN" || t.reason === "LOSE" || t.reason === "STAKE")
      .slice(-10)
      .map((t: any) => {
        if (t.reason === "WIN") cumulative += t.amount;
        else if (t.reason === "LOSE" || t.reason === "STAKE") cumulative += t.amount;
        const d = new Date(t.created_at);
        return {
          label: `${d.getMonth() + 1}/${d.getDate()}`,
          value: cumulative,
        };
      });
    return points.length > 0 ? points : [{ label: "Now", value: 0 }];
  }, [transactions]);

  // Build bet history from transactions
  const betHistory = useMemo(() => {
    const stakes = transactions.filter((t: any) => t.reason === "STAKE");
    return stakes.slice(0, 20).map((t: any) => ({
      id: t.tx_id,
      headline: `Round ${t.round_id?.slice(0, 8) ?? "—"}`,
      staked: Math.abs(t.amount),
      timeAgo: timeAgo(t.created_at),
      // Find matching win/loss
      isWin: transactions.some(
        (w: any) => w.round_id === t.round_id && w.reason === "WIN"
      ),
      payout:
        transactions.find(
          (w: any) => w.round_id === t.round_id && w.reason === "WIN"
        )?.amount ?? 0,
    }));
  }, [transactions]);

  const STAT_CARDS = [
    { label: "WIN RATE", value: `${stats.winRate}%`, color: "#0D9488", valueColor: "#0D9488", icon: Target },
    { label: "TOTAL BETS", value: stats.totalBets.toString(), color: "#C2724A", valueColor: "#292524", icon: BarChart3 },
    { label: "WINS / LOSSES", value: `${stats.wins} / ${stats.losses}`, color: "#0D9488", valueColor: "#292524", icon: Trophy },
    { label: "CURRENT STREAK", value: stats.currentStreak.toString(), color: "#C2724A", valueColor: "#C2724A", icon: Flame },
    { label: "TOTAL STAKED", value: stats.totalStaked.toLocaleString(), color: "#B8935A", valueColor: "#292524", icon: Coins },
    { label: "BEST STREAK", value: stats.bestStreak.toString(), color: "#B8935A", valueColor: "#B8935A", icon: Award },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <span className="text-2xl font-bold text-[#292524] tracking-tight" style={{ fontFamily: "DM Sans, sans-serif" }}>
          TruthStake
        </span>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F1F1] border border-[#E7E5E4]">
          <Coins className="w-4 h-4 text-[#C2724A]" />
          <span className="font-credit text-sm font-bold text-[#292524]">
            {user.credits.toLocaleString()}
          </span>
        </div>
      </header>

      <div className="px-6 py-5 space-y-5 pb-6">
        {/* Profile */}
        <div className="flex items-center gap-3.5">
          <div className="w-[52px] h-[52px] rounded-full bg-gradient-to-br from-[#C2724A] to-[#B8935A] flex items-center justify-center">
            <span className="text-xl font-bold text-white" style={{ fontFamily: "DM Sans, sans-serif" }}>
              {(user.username || "?").slice(0, 2).toUpperCase()}
            </span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#292524]" style={{ fontFamily: "DM Sans, sans-serif" }}>
              {user.username || "Guest"}
            </h2>
            <p className="font-credit text-[11px] text-[#A8A29E]">
              {user.email || "Not logged in"}
            </p>
          </div>
        </div>

        {/* Log in / Log out */}
        {user.isLoggedIn ? (
          <button
            onClick={() => { logout(); router.push("/login"); }}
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

        {/* Balance Card */}
        <div className="rounded-[20px] bg-gradient-to-br from-[#C2724A] to-[#B8935A] p-6 shadow-[0_8px_24px_rgba(194,114,74,0.125)]">
          <p className="font-credit text-xs font-medium tracking-wider text-white/80">
            CREDIT BALANCE
          </p>
          <p className="font-credit text-5xl font-bold text-white mt-1 tracking-tighter" style={{ lineHeight: 0.85 }}>
            {user.credits.toLocaleString()}
          </p>
          <div className="flex gap-4 mt-4">
            <div className="flex-1">
              <p className="font-credit text-[10px] font-medium tracking-wider text-white/60">
                WIN RATE
              </p>
              <p className="font-credit text-xl font-bold text-white">
                {stats.winRate}%
              </p>
            </div>
            <div className="flex-1">
              <p className="font-credit text-[10px] font-medium tracking-wider text-white/60">
                TOTAL STAKED
              </p>
              <p className="font-credit text-xl font-bold text-white">
                {stats.totalStaked.toLocaleString()}
              </p>
            </div>
            <div className="flex-1">
              <p className="font-credit text-[10px] font-medium tracking-wider text-white/60">
                NET P/L
              </p>
              <p className="font-credit text-xl font-bold text-white">
                {isPositiveProfit ? "+" : ""}{stats.netProfit}
              </p>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex gap-1 p-1 rounded-xl bg-[#F1F1F1]">
          {(["stats", "profit", "history"] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-lg text-[13px] transition-all ${
                activeTab === tab
                  ? "bg-white font-semibold text-[#292524] shadow-[0_2px_4px_rgba(0,0,0,0.03)]"
                  : "font-medium text-[#A8A29E]"
              }`}
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Stats Tab */}
        {activeTab === "stats" && (
          <div className="space-y-2">
            {[0, 2, 4].map((startIdx) => (
              <div key={startIdx} className="flex gap-2">
                {STAT_CARDS.slice(startIdx, startIdx + 2).map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="flex-1 flex flex-col items-center gap-2 rounded-[14px] bg-white border border-[#E7E5E4] px-3.5 pt-0 pb-3.5 shadow-[0_4px_16px_rgba(41,37,36,0.024)] overflow-hidden"
                    >
                      <div
                        className="w-full h-[3px] rounded-t-[3px]"
                        style={{ backgroundColor: card.color }}
                      />
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center mt-2"
                        style={{ backgroundColor: card.color + "26" }}
                      >
                        <Icon className="w-4 h-4" style={{ color: card.color }} />
                      </div>
                      <span className="font-credit text-[9px] font-medium tracking-[0.5px] text-[#A8A29E]">
                        {card.label}
                      </span>
                      <span
                        className="font-credit text-[26px] font-bold"
                        style={{ color: card.valueColor, letterSpacing: -1 }}
                      >
                        {card.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
            {stats.totalBets > 0 && (
              <p className="text-[13px] font-medium text-[#78716C] text-center pt-2" style={{ fontFamily: "DM Sans, sans-serif" }}>
                {stats.winRate >= 60 ? "Great prediction accuracy!" : "Keep staking to improve your stats!"}
              </p>
            )}
          </div>
        )}

        {/* Profit Tab */}
        {activeTab === "profit" && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-white border border-[#E7E5E4] p-4 shadow-[0_4px_16px_rgba(41,37,36,0.024)]">
              <div className="flex items-center justify-between mb-2">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#292524]" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Cumulative P&L
                  </p>
                  <div className="flex items-center gap-2">
                    <span className={`font-credit text-xl font-bold ${isPositiveProfit ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
                      {isPositiveProfit ? "+" : ""}{stats.netProfit}
                    </span>
                    <span className={`font-credit text-xs font-medium ${isPositiveProfit ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
                      {isPositiveProfit ? "+" : ""}{stats.roi}%
                    </span>
                  </div>
                </div>
                <div className="flex gap-0.5 rounded-lg bg-[#F1F1F1] p-[3px]">
                  {(["1W", "1M", "All"] as const).map((period) => (
                    <button
                      key={period}
                      onClick={() => setChartPeriod(period)}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-medium transition-all ${
                        chartPeriod === period
                          ? "bg-white text-[#292524] shadow-sm"
                          : "text-[#A8A29E]"
                      }`}
                      style={{ fontFamily: "DM Sans, sans-serif" }}
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl overflow-hidden bg-[#FAFAF9]">
                <ResponsiveContainer width="100%" height={150}>
                  <AreaChart data={pnlData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pnlGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={isPositiveProfit ? "#0D9488" : "#C2724A"} stopOpacity={0.15} />
                        <stop offset="100%" stopColor={isPositiveProfit ? "#0D9488" : "#C2724A"} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#A8A29E", fontSize: 9, fontFamily: "JetBrains Mono" }}
                      dy={8}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke={isPositiveProfit ? "#0D9488" : "#C2724A"}
                      strokeWidth={2.5}
                      fill="url(#pnlGradient)"
                      dot={false}
                      activeDot={{ r: 5, fill: isPositiveProfit ? "#0D9488" : "#C2724A", stroke: "#fff", strokeWidth: 2.5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Profit Breakdown */}
            <div className="space-y-3">
              <p className="font-credit text-[10px] font-semibold tracking-[1px] text-[#78716C]">
                PROFIT BREAKDOWN
              </p>

              <div className="flex gap-2">
                <div className="flex-1 flex flex-col items-center gap-2 rounded-[14px] bg-white border border-[#E7E5E4] px-3.5 pt-0 pb-3.5 shadow-[0_4px_16px_rgba(41,37,36,0.024)] overflow-hidden">
                  <div className="w-full h-[3px] rounded-t-[3px] bg-[#0D9488]" />
                  <div className="w-7 h-7 rounded-full flex items-center justify-center mt-2 bg-[#0D9488]/15">
                    <TrendingUp className="w-4 h-4 text-[#0D9488]" />
                  </div>
                  <span className="font-credit text-[9px] font-medium tracking-[0.5px] text-[#A8A29E]">
                    TOTAL WON
                  </span>
                  <span className="font-credit text-[26px] font-bold text-[#0D9488]" style={{ letterSpacing: -1 }}>
                    +{stats.totalWon.toLocaleString()}
                  </span>
                </div>
                <div className="flex-1 flex flex-col items-center gap-2 rounded-[14px] bg-white border border-[#E7E5E4] px-3.5 pt-0 pb-3.5 shadow-[0_4px_16px_rgba(41,37,36,0.024)] overflow-hidden">
                  <div className="w-full h-[3px] rounded-t-[3px] bg-[#C2724A]" />
                  <div className="w-7 h-7 rounded-full flex items-center justify-center mt-2 bg-[#C2724A]/15">
                    <TrendingDown className="w-4 h-4 text-[#C2724A]" />
                  </div>
                  <span className="font-credit text-[9px] font-medium tracking-[0.5px] text-[#A8A29E]">
                    TOTAL LOST
                  </span>
                  <span className="font-credit text-[26px] font-bold text-[#C2724A]" style={{ letterSpacing: -1 }}>
                    -{stats.totalLost.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[14px] bg-white border border-[#E7E5E4] px-[18px] py-4 shadow-[0_4px_16px_rgba(41,37,36,0.024)]">
                <div className="flex items-center gap-3">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center ${isPositiveProfit ? "bg-[#0D9488]/10" : "bg-[#C2724A]/10"}`}>
                    {isPositiveProfit ? <TrendingUp className="w-3 h-3 text-[#0D9488]" /> : <TrendingDown className="w-3 h-3 text-[#C2724A]" />}
                  </div>
                  <span className="text-sm font-semibold text-[#78716C]" style={{ fontFamily: "DM Sans, sans-serif" }}>
                    Net Profit
                  </span>
                </div>
                <span className={`font-credit text-[22px] font-bold ${isPositiveProfit ? "text-[#0D9488]" : "text-[#C2724A]"}`}>
                  {isPositiveProfit ? "+" : ""}{stats.netProfit}
                </span>
              </div>

              <div className="flex gap-2">
                <div className="flex-1 flex flex-col items-center gap-1 rounded-[14px] bg-white border border-[#E7E5E4] p-3.5 shadow-[0_4px_16px_rgba(41,37,36,0.024)]">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center bg-[#B8935A]/13">
                    <Percent className="w-3 h-3 text-[#B8935A]" />
                  </div>
                  <span className="font-credit text-[9px] font-medium tracking-[0.5px] text-[#A8A29E]">
                    ROI
                  </span>
                  <span className={`font-credit text-xl font-bold ${isPositiveProfit ? "text-[#0D9488]" : "text-[#C2724A]"}`} style={{ letterSpacing: -0.5 }}>
                    {isPositiveProfit ? "+" : ""}{stats.roi}%
                  </span>
                </div>
                <div className="flex-1 flex flex-col items-center gap-1 rounded-[14px] bg-white border border-[#E7E5E4] p-3.5 shadow-[0_4px_16px_rgba(41,37,36,0.024)]">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center bg-[#C2724A]/13">
                    <Calculator className="w-3 h-3 text-[#C2724A]" />
                  </div>
                  <span className="font-credit text-[9px] font-medium tracking-[0.5px] text-[#A8A29E]">
                    AVG BET
                  </span>
                  <span className="font-credit text-xl font-bold text-[#292524]" style={{ letterSpacing: -0.5 }}>
                    {stats.avgBet}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* History Tab */}
        {activeTab === "history" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#292524]" style={{ fontFamily: "DM Sans, sans-serif" }}>
                Bet History
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F1F1F1] font-credit text-xs text-[#78716C]">
                {stats.totalBets} bets
              </span>
            </div>

            {betHistory.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm text-[#A8A29E]">No bets yet. Start staking to see your history!</p>
              </div>
            ) : (
              betHistory.map((bet: any) => (
                <div
                  key={bet.id}
                  className="flex items-center gap-3 rounded-xl bg-white border border-[#E7E5E4] px-3.5 py-3"
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      bet.isWin ? "bg-[#0D9488]/13" : "bg-[#C2724A]/8"
                    }`}
                  >
                    {bet.isWin ? (
                      <TrendingUp className="w-4 h-4 text-[#0D9488]" />
                    ) : (
                      <TrendingDown className="w-4 h-4 text-[#C2724A]" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-[13px] font-semibold text-[#292524] truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>
                      {bet.headline}
                    </p>
                    <span className="font-credit text-[9px] text-[#A8A29E]">
                      {bet.timeAgo}
                    </span>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <p className="font-credit text-xs font-medium text-[#78716C]">
                      -{bet.staked}
                    </p>
                    <p
                      className={`font-credit text-sm font-bold ${
                        bet.isWin ? "text-[#0D9488]" : "text-[#C2724A]"
                      }`}
                    >
                      {bet.isWin ? `+${bet.payout}` : "0"}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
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
