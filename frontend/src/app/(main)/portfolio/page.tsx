"use client";

import {
  TRANSACTIONS,
  USER_VOTES,
  ROUNDS,
  getArticle,
} from "@/lib/data/fake";
import { useUser } from "@/lib/user-context";
import { Coins, Clock, ShieldCheck, ShieldX, Settings, LogOut, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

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

// Active rounds the user could have stakes on — join with user votes
const activeRounds = ROUNDS.filter((r) => r.status === "open").map((round) => ({
  round,
  vote: USER_VOTES.find((v) => v.round_id === round.round_id) ?? null,
}));

// Past stakes from user votes
const pastStakes = USER_VOTES.map((vote) => {
  const round = ROUNDS.find((r) => r.round_id === vote.round_id);
  const article = round ? getArticle(round.article_id) : undefined;
  return { vote, round, article };
}).filter((b) => b.article);

function timeLeft(closesAt: string): string {
  const diff = new Date(closesAt).getTime() - Date.now();
  if (diff <= 0) return "Ended";
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  return `${hrs}h ${mins}m left`;
}

export default function PortfolioPage() {
  const { user, logout } = useUser();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  return (
    <div className="min-h-screen bg-[#FAFAF9]">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-[#E7E5E4] bg-[#FAFAF9]">
        <span className="text-2xl font-bold text-[#292524] tracking-tight">
          TruthStake
        </span>
        <div className="flex items-center gap-2">
          <Link
            href="/preferences"
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-[#F1F1F1] transition-colors"
            title="Preferences"
          >
            <Settings className="h-5 w-5 text-[#78716C]" />
          </Link>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F1F1F1] border border-[#E7E5E4]">
            <Coins className="w-4 h-4 text-[#C2724A]" />
            <span className="font-credit text-sm font-bold text-[#292524]">
              {user.credits.toLocaleString()}
            </span>
          </div>
        </div>
      </header>

      <div className="px-6 py-4 space-y-5 pb-24">
        {/* User Profile Card */}
        <div className="rounded-2xl bg-white border border-[#E7E5E4] px-5 py-4 flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#C2724A]/10 text-[#C2724A] text-lg font-bold uppercase">
            {user.username ? user.username.slice(0, 2) : <User className="h-5 w-5" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-[#292524] truncate">
              {user.username || "Guest"}
            </p>
            <p className="text-xs text-[#A8A29E] mt-0.5">
              {user.topics.length} topics &middot; {user.publishers.length} publishers
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E5E4] text-xs font-medium text-[#78716C] hover:bg-[#FEF2F2] hover:border-[#C2724A]/30 hover:text-[#C2724A] transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log out
          </button>
        </div>
        {/* Balance Card */}
        <div className="rounded-[20px] bg-gradient-to-br from-[#C2724A] to-[#B8935A] p-6 shadow-[0_8px_24px_rgba(194,114,74,0.2)]">
          <p className="font-credit text-xs font-medium tracking-wider text-white/80">
            CREDIT BALANCE
          </p>
          <p className="font-credit text-5xl font-bold text-white mt-1 tracking-tighter leading-none">
            {user.credits.toLocaleString()}
          </p>
          <div className="flex gap-6 mt-5">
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

        {/* Active Stakes */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#292524]">Active Stakes</h3>
            <span className="px-2.5 py-0.5 rounded-full bg-[#0D9488]/15 font-credit text-xs font-semibold text-[#0D9488]">
              {activeRounds.length} open
            </span>
          </div>

          {activeRounds.slice(0, 3).map(({ round, vote }) => {
            const article = getArticle(round.article_id);
            if (!article) return null;
            return (
              <div
                key={round.round_id}
                className="rounded-2xl bg-white border border-[#E7E5E4] p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#C2724A]/10 font-credit text-[10px] font-bold tracking-wider text-[#C2724A] uppercase">
                    {article.topic}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-[#A8A29E]">
                    <Clock className="h-3 w-3" />
                    {timeLeft(round.closes_at)}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-[#292524] leading-snug">
                  {article.headline}
                </h4>
                <div className="flex items-center justify-between text-xs">
                  {vote ? (
                    <>
                      <span className="text-[#0D9488] font-semibold capitalize">
                        &bull; {vote.vote_choice.replace("_", " ")}
                      </span>
                      <span className="text-[#78716C]">
                        {vote.credits_staked} credits
                      </span>
                    </>
                  ) : (
                    <span className="text-[#A8A29E] italic">No stake placed</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Past Stakes */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#292524]">Past Stakes</h3>
            <button className="text-xs font-medium text-[#C2724A]">
              See all
            </button>
          </div>

          {pastStakes.map(({ vote, article }) => {
            const isWin = vote.is_correct === true;
            return (
              <div
                key={vote.vote_id}
                className="flex items-center gap-3 rounded-xl bg-white border border-[#E7E5E4] px-4 py-3"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#292524] truncate">
                    {article!.headline}
                  </p>
                  <p className="font-credit text-[11px] text-[#A8A29E] mt-0.5">
                    {vote.vote_choice === "credible"
                      ? "Credible"
                      : "Not Credible"}{" "}
                    &middot; {vote.credits_staked} credits
                  </p>
                </div>
                <div className="shrink-0 flex items-center gap-1.5">
                  {isWin ? (
                    <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D9488]/15">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
                      <span className="font-credit text-xs font-bold text-[#0D9488]">
                        +{vote.payout_received}
                      </span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C2724A]/10">
                      <ShieldX className="w-3.5 h-3.5 text-[#C2724A]" />
                      <span className="font-credit text-xs font-bold text-[#C2724A]">
                        -{vote.credits_staked}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
