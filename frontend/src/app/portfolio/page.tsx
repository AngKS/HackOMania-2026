"use client";

import { mockUserProfile, mockBetHistory, timeAgo } from "@/lib/mock-data";
import {
  Trophy,
  Flame,
  Target,
  TrendingUp,
  Coins,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  Tooltip,
} from "recharts";

// Fake cumulative P&L data
const pnlData = [
  { day: "D1", pnl: 0 },
  { day: "D2", pnl: 28 },
  { day: "D3", pnl: -2 },
  { day: "D4", pnl: 65 },
  { day: "D5", pnl: 120 },
  { day: "D6", pnl: 95 },
  { day: "D7", pnl: 180 },
  { day: "D8", pnl: 250 },
  { day: "D9", pnl: 220 },
  { day: "D10", pnl: 350 },
  { day: "D11", pnl: 410 },
  { day: "D12", pnl: 530 },
  { day: "D13", pnl: 620 },
  { day: "D14", pnl: 830 },
];

// ── Stat Card ────────────────────────────────────────────────────────
function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: string;
}) {
  return (
    <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-4 hover:border-[#2a2a3c] transition-colors">
      <Icon className="w-4 h-4 text-[#44445a] mb-2.5" />
      <p className="text-[10px] text-[#55556a] uppercase tracking-wider">
        {label}
      </p>
      <p
        className="text-xl font-bold mt-0.5 tabular-nums"
        style={{ color: accent ?? "#e8e8f0" }}
      >
        {value}
      </p>
    </div>
  );
}

// ── Bet History Card ─────────────────────────────────────────────────
function BetCard({ bet }: { bet: (typeof mockBetHistory)[number] }) {
  const voteColor =
    bet.vote === "credible" ? "#00d4aa" : "#ff4757";

  return (
    <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-4 mb-3 hover:border-[#2a2a3c] transition-colors">
      <div className="flex items-start gap-3">
        {/* Win/loss indicator */}
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            bet.isCorrect
              ? "bg-[#00d4aa]/10 text-[#00d4aa]"
              : "bg-[#ff4757]/10 text-[#ff4757]"
          }`}
        >
          {bet.isCorrect ? (
            <ArrowUpRight className="w-5 h-5" />
          ) : (
            <ArrowDownRight className="w-5 h-5" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-[#e8e8f0] leading-snug truncate">
            {bet.articleHeadline}
          </h3>
          <div className="flex items-center gap-2 mt-1.5 text-[10px] text-[#55556a]">
            <span
              className="px-2 py-0.5 rounded-full font-medium"
              style={{
                color: voteColor,
                background: `${voteColor}10`,
              }}
            >
              {bet.vote === "credible" ? "Credible" : "Not Credible"}
            </span>
            <span>{bet.sourceName}</span>
            <span>{timeAgo(bet.date)}</span>
          </div>
        </div>

        {/* Payout */}
        <div className="text-right shrink-0">
          <p className="text-xs text-[#55556a]">
            -{bet.stake}
          </p>
          <p
            className="text-sm font-bold tabular-nums"
            style={{
              color: bet.isCorrect ? "#00d4aa" : "#ff4757",
            }}
          >
            {bet.isCorrect ? `+${bet.payout}` : "0"}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────
export default function PortfolioPage() {
  return (
    <div className="min-h-screen bg-[#08080c] relative">
      {/* Background accent */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,_rgba(245,158,11,0.03)_0%,_transparent_50%)]" />

      <div className="relative z-10 max-w-lg mx-auto px-5 py-6">
        {/* Profile header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#818cf8] to-[#a78bfa] flex items-center justify-center text-base font-bold text-white">
            {mockUserProfile.username[0].toUpperCase()}
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#e8e8f0]">
              {mockUserProfile.username}
            </h1>
            <p className="text-xs text-[#55556a]">
              Joined{" "}
              {mockUserProfile.joinedAt.toLocaleDateString("en-US", {
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
        </div>

        {/* Credit balance */}
        <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-5 mb-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-[#55556a] uppercase tracking-wider">
              Credit Balance
            </p>
            <Coins className="w-4 h-4 text-[#f59e0b]" />
          </div>
          <p className="text-4xl font-bold text-[#e8e8f0] tabular-nums">
            {mockUserProfile.credits.toLocaleString()}
          </p>
          <div className="flex items-center gap-1 mt-1">
            <ArrowUpRight className="w-3.5 h-3.5 text-[#00d4aa]" />
            <span className="text-xs text-[#00d4aa] font-medium">
              +{mockUserProfile.netProfit} net profit
            </span>
          </div>
        </div>

        {/* P&L Chart */}
        <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-4 mb-4">
          <p className="text-xs text-[#55556a] uppercase tracking-wider mb-3">
            Profit & Loss
          </p>
          <ResponsiveContainer width="100%" height={120}>
            <AreaChart data={pnlData}>
              <defs>
                <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00d4aa" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#00d4aa" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#44445a", fontSize: 10 }}
              />
              <Tooltip
                contentStyle={{
                  background: "#1a1a24",
                  border: "1px solid #2a2a3c",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#e8e8f0",
                }}
                formatter={(value) => [`${value} credits`, "P&L"]}
              />
              <Area
                type="monotone"
                dataKey="pnl"
                stroke="#00d4aa"
                strokeWidth={2}
                fill="url(#pnlGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <StatCard
            label="Win Rate"
            value={`${mockUserProfile.winRate}%`}
            icon={Target}
            accent="#00d4aa"
          />
          <StatCard
            label="Total Bets"
            value={mockUserProfile.totalBets.toString()}
            icon={Zap}
          />
          <StatCard
            label="Wins / Losses"
            value={`${mockUserProfile.wins} / ${mockUserProfile.losses}`}
            icon={Trophy}
          />
          <StatCard
            label="Streak"
            value={`${mockUserProfile.streak} current`}
            icon={Flame}
            accent="#f59e0b"
          />
          <StatCard
            label="Total Staked"
            value={mockUserProfile.totalStaked.toLocaleString()}
            icon={Coins}
          />
          <StatCard
            label="Best Streak"
            value={mockUserProfile.bestStreak.toString()}
            icon={TrendingUp}
            accent="#818cf8"
          />
        </div>

        {/* Bet history */}
        <div className="flex items-center gap-2 mb-3">
          <h2 className="text-xs font-semibold text-[#8888a0] uppercase tracking-wider">
            Bet History
          </h2>
          <span className="text-[10px] text-[#44445a]">
            {mockBetHistory.length} bets
          </span>
        </div>
        {mockBetHistory.map((bet) => (
          <BetCard key={bet.id} bet={bet} />
        ))}
      </div>
    </div>
  );
}
