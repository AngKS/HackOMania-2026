"use client";

import {
  AreaChart,
  Area,
  XAxis,
  ResponsiveContainer,
} from "recharts";
import {
  CURRENT_USER,
  TRANSACTIONS,
  USER_VOTES,
  ROUNDS,
  getArticle,
} from "@/lib/data/fake";
import {
  Coins,
  TrendingUp,
  Target,
  Flame,
  Trophy,
  Zap,
  ShieldCheck,
  ShieldX,
} from "lucide-react";

// Computed stats
const totalStaked = TRANSACTIONS.filter((t) => t.reason === "STAKE").reduce(
  (sum, t) => sum + Math.abs(t.amount),
  0
);
const totalWon = TRANSACTIONS.filter((t) => t.reason === "WIN").reduce(
  (sum, t) => sum + t.amount,
  0
);
const correctVotes = USER_VOTES.filter((v) => v.is_correct === true).length;
const totalVotes = USER_VOTES.length;
const winRate =
  totalVotes > 0 ? Math.round((correctVotes / totalVotes) * 100) : 0;
const netPnl = totalWon - totalStaked;

// P&L chart data
const PNL_DATA = [
  { label: "Feb", value: 0 },
  { label: "W1", value: 20 },
  { label: "W2", value: -10 },
  { label: "W3", value: 35 },
  { label: "Mar 1", value: 50 },
  { label: "W4", value: 30 },
  { label: "Mar 7", value: netPnl > 0 ? netPnl : 18 },
];

// Bet history from user votes
const betHistory = USER_VOTES.map((vote) => {
  const round = ROUNDS.find((r) => r.round_id === vote.round_id);
  const article = round ? getArticle(round.article_id) : undefined;
  return { vote, round, article };
}).filter((b) => b.article);

export default function PortfolioPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <span className="text-2xl font-bold text-[#292524] tracking-tight">
          TruthStake
        </span>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F1F1] border border-[#E7E5E4]">
          <Coins className="w-4 h-4 text-[#C2724A]" />
          <span className="font-credit text-sm font-bold text-[#292524]">
            {CURRENT_USER.credits.toLocaleString()}
          </span>
        </div>
      </header>

      <div className="px-6 py-4 space-y-5 pb-24">
        {/* Profile header */}
        <div className="flex items-center gap-3.5">
          <div className="w-[52px] h-[52px] rounded-full bg-gradient-to-br from-[#C2724A] to-[#B8935A] flex items-center justify-center">
            <span className="text-xl font-bold text-white">
              {CURRENT_USER.username.slice(0, 2).toUpperCase()}
            </span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#292524]">
              {CURRENT_USER.username}
            </h2>
            <p className="font-credit text-[11px] text-[#A8A29E]">
              Joined Jan 2026
            </p>
          </div>
        </div>

        {/* Balance Card */}
        <div className="rounded-[20px] bg-gradient-to-br from-[#C2724A] to-[#B8935A] p-6 shadow-[0_8px_24px_rgba(194,114,74,0.2)]">
          <p className="font-credit text-xs font-medium tracking-wider text-white/80">
            CREDIT BALANCE
          </p>
          <p className="font-credit text-5xl font-bold text-white mt-1 tracking-tighter leading-none">
            {CURRENT_USER.credits.toLocaleString()}
          </p>
          <div className="flex gap-4 mt-4">
            <div>
              <p className="font-credit text-[10px] font-medium tracking-wider text-white/60">
                WIN RATE
              </p>
              <p className="font-credit text-xl font-bold text-white">
                {winRate}%
              </p>
            </div>
            <div>
              <p className="font-credit text-[10px] font-medium tracking-wider text-white/60">
                TOTAL STAKED
              </p>
              <p className="font-credit text-xl font-bold text-white">
                {totalStaked.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="font-credit text-[10px] font-medium tracking-wider text-white/60">
                NET P/L
              </p>
              <p className="font-credit text-xl font-bold text-white">
                {netPnl >= 0 ? "+" : ""}
                {netPnl}
              </p>
            </div>
          </div>
        </div>

        {/* P&L Chart */}
        <div className="rounded-2xl bg-white border border-[#E7E5E4] p-4">
          <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E] mb-3">
            CUMULATIVE P&L
          </p>
          <div className="relative">
            <ResponsiveContainer width="100%" height={140}>
              <AreaChart data={PNL_DATA}>
                <defs>
                  <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0D9488" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#0D9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#A8A29E", fontSize: 9 }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#0D9488"
                  strokeWidth={2}
                  fill="url(#pnlGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
            <div className="absolute top-6 left-6 flex items-center gap-1">
              <span className="font-credit text-[13px] font-bold text-[#0D9488]">
                +{netPnl > 0 ? netPnl : 18} net profit
              </span>
              <TrendingUp className="w-4 h-4 text-[#0D9488]" />
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="flex-1 rounded-[14px] bg-[#F1F1F1] p-3.5 flex flex-col items-center gap-1.5">
              <Target className="w-5 h-5 text-[#A8A29E]" />
              <span className="font-credit text-2xl font-bold text-[#292524]">
                {winRate}%
              </span>
              <span className="text-[10px] text-[#A8A29E]">Win Rate</span>
            </div>
            <div className="flex-1 rounded-[14px] bg-[#F1F1F1] p-3.5 flex flex-col items-center gap-1.5">
              <Flame className="w-5 h-5 text-[#A8A29E]" />
              <span className="font-credit text-2xl font-bold text-[#292524]">
                {totalVotes}
              </span>
              <span className="text-[10px] text-[#A8A29E]">Total Bets</span>
            </div>
          </div>
          <div className="flex gap-2">
            <div className="flex-1 rounded-[14px] bg-[#F1F1F1] p-3.5 flex flex-col items-center gap-1.5">
              <Trophy className="w-5 h-5 text-[#A8A29E]" />
              <span className="font-credit text-2xl font-bold text-[#292524]">
                {correctVotes} / {totalVotes - correctVotes}
              </span>
              <span className="text-[10px] text-[#A8A29E]">Wins / Losses</span>
            </div>
            <div className="flex-1 rounded-[14px] bg-[#F1F1F1] p-3.5 flex flex-col items-center gap-1.5">
              <Zap className="w-5 h-5 text-[#A8A29E]" />
              <span className="font-credit text-2xl font-bold text-[#292524]">
                {correctVotes > 0 ? correctVotes : 0}
              </span>
              <span className="text-[10px] text-[#A8A29E]">Streak</span>
            </div>
          </div>
          <div className="flex gap-2">
            <div className="flex-1 rounded-[14px] bg-[#F1F1F1] p-3.5 flex flex-col items-center gap-1.5">
              <Coins className="w-5 h-5 text-[#A8A29E]" />
              <span className="font-credit text-2xl font-bold text-[#292524]">
                {totalStaked.toLocaleString()}
              </span>
              <span className="text-[10px] text-[#A8A29E]">Total Staked</span>
            </div>
            <div className="flex-1 rounded-[14px] bg-[#F1F1F1] p-3.5 flex flex-col items-center gap-1.5">
              <TrendingUp className="w-5 h-5 text-[#A8A29E]" />
              <span className="font-credit text-2xl font-bold text-[#292524]">
                {correctVotes}
              </span>
              <span className="text-[10px] text-[#A8A29E]">Best Streak</span>
            </div>
          </div>
        </div>

        {/* Bet History */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#292524]">Bet History</h3>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F1F1F1] font-credit text-xs text-[#78716C]">
              {betHistory.length}
            </span>
          </div>

          {betHistory.map(({ vote, article }) => {
            const isWin = vote.is_correct === true;
            return (
              <div
                key={vote.vote_id}
                className="flex items-center gap-3 rounded-xl bg-white border border-[#E7E5E4] px-3.5 py-3"
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    isWin ? "bg-[#0D9488]/15" : "bg-[#C2724A]/10"
                  }`}
                >
                  {isWin ? (
                    <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
                  ) : (
                    <ShieldX className="w-4 h-4 text-[#C2724A]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#292524] truncate">
                    {article!.headline}
                  </p>
                  <p className="font-credit text-[10px] text-[#A8A29E]">
                    {vote.vote_choice === "credible"
                      ? "Credible"
                      : "Not Credible"}{" "}
                    &middot; {vote.credits_staked} staked
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p
                    className={`font-credit text-sm font-bold ${
                      isWin ? "text-[#0D9488]" : "text-[#C2724A]"
                    }`}
                  >
                    {isWin
                      ? `+${vote.payout_received}`
                      : `-${vote.credits_staked}`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
