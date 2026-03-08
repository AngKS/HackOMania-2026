"use client";

import { useState } from "react";
import type { Round } from "@/lib/schemas";
import { useUser } from "@/lib/user-context";
import { ShieldCheck, ShieldX, Check } from "lucide-react";

interface Props {
  round: Round;
}

export function VotePanel({ round }: Props) {
  const { user } = useUser();
  const [selectedVote, setSelectedVote] = useState<
    "credible" | "not_credible" | null
  >(null);
  const [stakeAmount, setStakeAmount] = useState(50);
  const [hasStaked, setHasStaked] = useState(false);

  const totalPool = round.total_credits_staked;
  const crediblePct =
    totalPool > 0
      ? Math.round((round.credible_credits / totalPool) * 100)
      : 50;
  const notCrediblePct = 100 - crediblePct;

  if (hasStaked) {
    return (
      <div className="w-full rounded-2xl bg-white border border-[#E7E5E4] p-6 shadow-[0_4px_16px_rgba(41,37,36,0.03)] text-center">
        <div className="w-14 h-14 rounded-full bg-[#0D9488]/15 border-2 border-[#0D9488] flex items-center justify-center mx-auto mb-4">
          <Check className="w-6 h-6 text-[#0D9488]" />
        </div>
        <h2 className="text-lg font-bold text-[#292524] mb-1">Stake Placed!</h2>
        <p className="text-sm text-[#78716C] mb-1">
          {stakeAmount} credits on{" "}
          <span
            className="font-semibold"
            style={{
              color: selectedVote === "credible" ? "#0D9488" : "#292524",
            }}
          >
            {selectedVote === "credible" ? "Credible" : "Not Credible"}
          </span>
        </p>
        <p className="text-xs text-[#A8A29E]">
          Results will be revealed when the round closes
        </p>
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_4px_16px_rgba(41,37,36,0.03)] space-y-4">
      <h3 className="text-lg font-bold text-[#292524]">Place Your Vote</h3>

      {/* Odds section */}
      <div className="space-y-2">
        <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E]">
          CURRENT ODDS
        </p>
        <div className="flex rounded-lg overflow-hidden bg-[#F1F1F1] h-8">
          <div
            className="flex items-center justify-center bg-[#0D9488] transition-all duration-500"
            style={{ width: `${crediblePct}%` }}
          >
            <span className="font-credit text-[11px] font-bold text-white">
              Credible {crediblePct}%
            </span>
          </div>
          <div className="flex items-center justify-center flex-1">
            <span className="font-credit text-[11px] font-semibold text-[#78716C]">
              {notCrediblePct}%
            </span>
          </div>
        </div>
        <p className="font-credit text-[11px] text-[#A8A29E]">
          Total pool: {totalPool.toLocaleString()} credits
        </p>
      </div>

      {/* Stake section */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#292524]">
            Stake Amount
          </span>
          <span className="font-credit text-[11px] font-medium text-[#A8A29E]">
            Balance: {user.credits.toLocaleString()}
          </span>
        </div>

        {/* Input with +/- */}
        <div className="flex items-center justify-between rounded-xl bg-[#FAFAF9] border border-[#D6D3D1] h-12 px-3.5">
          <button
            onClick={() => setStakeAmount(Math.max(1, stakeAmount - 10))}
            className="w-7 h-7 rounded-lg bg-[#F1F1F1] flex items-center justify-center text-[#78716C] hover:text-[#292524] transition-colors"
          >
            <span className="text-lg leading-none">-</span>
          </button>
          <span className="font-credit text-xl font-bold text-[#292524]">
            {stakeAmount}
          </span>
          <button
            onClick={() =>
              setStakeAmount(Math.min(user.credits, stakeAmount + 10))
            }
            className="w-7 h-7 rounded-lg bg-[#F1F1F1] flex items-center justify-center text-[#78716C] hover:text-[#292524] transition-colors"
          >
            <span className="text-lg leading-none">+</span>
          </button>
        </div>

        {/* Quick amounts */}
        <div className="flex gap-2">
          {[10, 25, 50, 100].map((amt) => (
            <button
              key={amt}
              onClick={() =>
                setStakeAmount(Math.min(user.credits, amt))
              }
              className={`flex-1 py-2 rounded-lg font-credit text-xs font-semibold transition-all ${
                stakeAmount === amt
                  ? "bg-[#C2724A]/10 text-[#C2724A] border border-[#C2724A]"
                  : "bg-[#F1F1F1] text-[#78716C]"
              }`}
            >
              {amt}
            </button>
          ))}
        </div>
      </div>

      {/* Vote buttons */}
      <div className="flex gap-2.5 pt-1">
        <button
          onClick={() => {
            setSelectedVote("credible");
            setHasStaked(true);
          }}
          className="flex-1 flex items-center justify-center gap-2 h-[52px] rounded-xl bg-[#0D9488] text-white font-bold text-[15px] hover:bg-[#0D9488]/90 active:scale-[0.98] transition-all"
        >
          <ShieldCheck className="w-[18px] h-[18px]" />
          Credible
        </button>
        <button
          onClick={() => {
            setSelectedVote("not_credible");
            setHasStaked(true);
          }}
          className="flex-1 flex items-center justify-center gap-2 h-[52px] rounded-xl bg-[#292524] text-white font-bold text-[15px] hover:bg-[#292524]/90 active:scale-[0.98] transition-all"
        >
          <ShieldX className="w-[18px] h-[18px]" />
          Not Credible
        </button>
      </div>
    </div>
  );
}
