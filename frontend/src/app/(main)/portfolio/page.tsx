"use client";

import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CreditDisplay } from "@/components/shared/credit-display";
import {
  CURRENT_USER,
  TRANSACTIONS,
  USER_VOTES,
  ROUNDS,
  getArticle,
} from "@/lib/data/fake";
import { cn } from "@/lib/utils";
import {
  TrendingUp,
  TrendingDown,
  Target,
  Flame,
  Award,
  Coins,
  Gift,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  Settings,
} from "lucide-react";
import Link from "next/link";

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
const winRate = totalVotes > 0 ? Math.round((correctVotes / totalVotes) * 100) : 0;
const netPnl = CURRENT_USER.credits - 100; // 100 = signup bonus

const REASON_CONFIG: Record<
  string,
  { icon: typeof Coins; label: string; color: string }
> = {
  SIGNUP_BONUS: { icon: Gift, label: "Signup Bonus", color: "text-primary" },
  STAKE: { icon: ArrowUpRight, label: "Staked", color: "text-not-credible" },
  WIN: { icon: ArrowDownLeft, label: "Won Payout", color: "text-credible" },
  LOSE: { icon: TrendingDown, label: "Lost Stake", color: "text-not-credible" },
  REFUND: { icon: RotateCcw, label: "Refund", color: "text-muted-foreground" },
  ADMIN_CREDIT: { icon: Coins, label: "Admin Credit", color: "text-primary" },
  ADMIN_DEBIT: { icon: Coins, label: "Admin Debit", color: "text-not-credible" },
};

export default function PortfolioPage() {
  return (
    <div className="space-y-6">
      {/* Balance header */}
      <div className="px-4 pt-6 sm:px-6 text-center">
        <p className="text-xs text-muted-foreground uppercase tracking-widest mb-2">
          Your Balance
        </p>
        <CreditDisplay
          amount={CURRENT_USER.credits}
          size="lg"
          className="justify-center mb-3"
        />
        <div className="flex items-center justify-center gap-4 text-sm">
          <span className="flex items-center gap-1">
            <Target className="h-3.5 w-3.5 text-primary" />
            <span className="text-muted-foreground">Win Rate:</span>
            <span className="font-semibold">{winRate}%</span>
          </span>
          <span className="flex items-center gap-1">
            {netPnl >= 0 ? (
              <TrendingUp className="h-3.5 w-3.5 text-credible" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5 text-not-credible" />
            )}
            <span className="text-muted-foreground">P&L:</span>
            <span
              className={cn(
                "font-credit font-semibold",
                netPnl >= 0 ? "text-credible" : "text-not-credible"
              )}
            >
              {netPnl >= 0 ? "+" : ""}
              {netPnl}
            </span>
          </span>
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 px-4 sm:px-6">
        <Card className="p-4 border-border">
          <div className="flex items-center gap-2 mb-2">
            <Target className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              Rounds Played
            </span>
          </div>
          <p className="font-credit text-xl font-bold">{totalVotes}</p>
        </Card>
        <Card className="p-4 border-border">
          <div className="flex items-center gap-2 mb-2">
            <Coins className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              Total Staked
            </span>
          </div>
          <p className="font-credit text-xl font-bold">
            {totalStaked.toLocaleString()}
          </p>
        </Card>
        <Card className="p-4 border-border">
          <div className="flex items-center gap-2 mb-2">
            <Award className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Total Won</span>
          </div>
          <p className="font-credit text-xl font-bold text-credible">
            {totalWon.toLocaleString()}
          </p>
        </Card>
        <Card className="p-4 border-border">
          <div className="flex items-center gap-2 mb-2">
            <Flame className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Win Streak</span>
          </div>
          <p className="font-credit text-xl font-bold">1</p>
        </Card>
      </div>

      <Separator className="mx-4 sm:mx-6" />

      {/* Transaction history */}
      <div className="px-4 sm:px-6 space-y-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">
          Transaction History
        </h2>
        <div className="space-y-1">
          {TRANSACTIONS.slice()
            .reverse()
            .map((tx) => {
              const config = REASON_CONFIG[tx.reason] ?? {
                icon: Coins,
                label: tx.reason,
                color: "text-muted-foreground",
              };
              const Icon = config.icon;
              const article =
                tx.round_id && tx.reason !== "SIGNUP_BONUS"
                  ? (() => {
                      const round = ROUNDS.find(
                        (r) => r.round_id === tx.round_id
                      );
                      return round ? getArticle(round.article_id) : null;
                    })()
                  : null;

              return (
                <div
                  key={tx.tx_id}
                  className="flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-muted/50 transition-colors"
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted",
                      config.color
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {config.label}
                    </p>
                    {article && (
                      <p className="text-[10px] text-muted-foreground truncate">
                        {article.headline}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={cn(
                        "font-credit text-sm font-semibold",
                        tx.amount >= 0 ? "text-credible" : "text-not-credible"
                      )}
                    >
                      {tx.amount >= 0 ? "+" : ""}
                      {tx.amount}
                    </p>
                    <p className="font-credit text-[10px] text-muted-foreground">
                      Bal: {tx.balance_after}
                    </p>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Preferences link */}
      <div className="px-4 pb-4 sm:px-6">
        <Link
          href="/onboarding"
          className="flex items-center gap-2 rounded-lg border border-border px-4 py-3 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
        >
          <Settings className="h-4 w-4" />
          Edit Topic & Publisher Preferences
        </Link>
      </div>
    </div>
  );
}
