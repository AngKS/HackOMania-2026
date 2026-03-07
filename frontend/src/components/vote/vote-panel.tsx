"use client";

import { useState } from "react";
import { mockCurrentRound, mockUserProfile } from "@/lib/mock-data";
import { X } from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function VotePanel({ isOpen, onClose }: Props) {
  const [selectedVote, setSelectedVote] = useState<
    "credible" | "not_credible" | null
  >(null);
  const [stakeAmount, setStakeAmount] = useState(10);
  const [hasStaked, setHasStaked] = useState(false);

  const totalPool = mockCurrentRound.totalCreditsStaked;
  const crediblePct =
    totalPool > 0
      ? (mockCurrentRound.credibleCredits / totalPool) * 100
      : 50;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative w-full max-w-lg bg-[#0e0e14] rounded-t-3xl border-t border-[#1e1e2e] animate-slide-up">
        {/* Handle + close */}
        <div className="flex items-center justify-between px-6 pt-4 pb-2">
          <div />
          <div className="w-10 h-1 bg-[#2a2a3c] rounded-full" />
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#1a1a24] flex items-center justify-center text-[#55556a] hover:text-[#e8e8f0] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pb-8">
          {!hasStaked ? (
            <>
              <h2 className="text-lg font-bold text-[#e8e8f0] mb-1">
                Place Your Stake
              </h2>
              <p className="text-xs text-[#55556a] mb-5">
                Choose a side and stake your credits
              </p>

              {/* Odds bar */}
              <div className="mb-6">
                <div className="flex justify-between text-xs mb-2">
                  <span className="text-[#00d4aa] font-medium">
                    Credible {crediblePct.toFixed(0)}%
                  </span>
                  <span className="text-[#ff4757] font-medium">
                    Not Credible {(100 - crediblePct).toFixed(0)}%
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#1a1a24] rounded-full overflow-hidden flex">
                  <div
                    className="h-full bg-gradient-to-r from-[#00d4aa] to-[#00b894] transition-all duration-500"
                    style={{ width: `${crediblePct}%` }}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-[#ff6b6b] to-[#ff4757] transition-all duration-500"
                    style={{ width: `${100 - crediblePct}%` }}
                  />
                </div>
                <p className="text-[10px] text-[#44445a] mt-1.5 text-center">
                  Total pool: {totalPool.toLocaleString()} credits
                </p>
              </div>

              {/* Vote buttons */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                <button
                  onClick={() => setSelectedVote("credible")}
                  className={`relative p-4 rounded-2xl border-2 transition-all duration-200 ${
                    selectedVote === "credible"
                      ? "border-[#00d4aa] bg-[#00d4aa]/8 shadow-[0_0_20px_rgba(0,212,170,0.15)]"
                      : "border-[#1e1e2e] hover:border-[#00d4aa]/40"
                  }`}
                >
                  <span
                    className={`text-base font-bold ${
                      selectedVote === "credible"
                        ? "text-[#00d4aa]"
                        : "text-[#8888a0]"
                    }`}
                  >
                    Credible
                  </span>
                  <p className="text-[10px] text-[#55556a] mt-1">
                    {mockCurrentRound.credibleCredits.toLocaleString()} staked
                  </p>
                </button>
                <button
                  onClick={() => setSelectedVote("not_credible")}
                  className={`relative p-4 rounded-2xl border-2 transition-all duration-200 ${
                    selectedVote === "not_credible"
                      ? "border-[#ff4757] bg-[#ff4757]/8 shadow-[0_0_20px_rgba(255,71,87,0.15)]"
                      : "border-[#1e1e2e] hover:border-[#ff4757]/40"
                  }`}
                >
                  <span
                    className={`text-base font-bold ${
                      selectedVote === "not_credible"
                        ? "text-[#ff4757]"
                        : "text-[#8888a0]"
                    }`}
                  >
                    Not Credible
                  </span>
                  <p className="text-[10px] text-[#55556a] mt-1">
                    {mockCurrentRound.notCredibleCredits.toLocaleString()} staked
                  </p>
                </button>
              </div>

              {/* Stake amount */}
              <div className="bg-[#0a0a0f] border border-[#1e1e2e] rounded-2xl p-5 mb-6">
                <p className="text-xs text-[#8888a0] mb-3">Stake Amount</p>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() =>
                      setStakeAmount(Math.max(1, stakeAmount - 10))
                    }
                    className="w-11 h-11 rounded-full bg-[#1a1a24] border border-[#2a2a3c] text-lg font-bold text-[#8888a0] hover:text-[#e8e8f0] hover:border-[#3a3a4c] transition-all active:scale-95"
                  >
                    -
                  </button>
                  <div className="flex-1 text-center">
                    <span className="text-4xl font-bold text-[#e8e8f0] tabular-nums">
                      {stakeAmount}
                    </span>
                    <p className="text-[10px] text-[#44445a] mt-0.5">credits</p>
                  </div>
                  <button
                    onClick={() =>
                      setStakeAmount(
                        Math.min(mockUserProfile.credits, stakeAmount + 10)
                      )
                    }
                    className="w-11 h-11 rounded-full bg-[#1a1a24] border border-[#2a2a3c] text-lg font-bold text-[#8888a0] hover:text-[#e8e8f0] hover:border-[#3a3a4c] transition-all active:scale-95"
                  >
                    +
                  </button>
                </div>
                {/* Quick amount buttons */}
                <div className="flex justify-center gap-2 mt-3">
                  {[10, 25, 50, 100].map((amt) => (
                    <button
                      key={amt}
                      onClick={() =>
                        setStakeAmount(
                          Math.min(mockUserProfile.credits, amt)
                        )
                      }
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                        stakeAmount === amt
                          ? "bg-[#222233] text-[#e8e8f0]"
                          : "text-[#55556a] hover:text-[#8888a0]"
                      }`}
                    >
                      {amt}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-[#44445a] mt-2 text-center">
                  Balance: {mockUserProfile.credits.toLocaleString()} credits
                </p>
              </div>

              {/* Confirm */}
              <button
                onClick={() => selectedVote && setHasStaked(true)}
                disabled={!selectedVote}
                className={`w-full py-4 rounded-2xl font-bold text-base transition-all duration-200 ${
                  selectedVote
                    ? "bg-[#f59e0b] text-[#08080c] hover:bg-[#fbbf24] active:scale-[0.98] shadow-[0_0_30px_rgba(245,158,11,0.2)]"
                    : "bg-[#1a1a24] text-[#44445a] cursor-not-allowed"
                }`}
              >
                {selectedVote
                  ? `Stake ${stakeAmount} on ${selectedVote === "credible" ? "Credible" : "Not Credible"}`
                  : "Select a side to stake"}
              </button>
            </>
          ) : (
            /* Success state */
            <div className="text-center py-8">
              <div className="w-16 h-16 rounded-full bg-[#00d4aa]/10 border-2 border-[#00d4aa] flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">&#10003;</span>
              </div>
              <h2 className="text-xl font-bold text-[#e8e8f0] mb-2">
                Stake Placed!
              </h2>
              <p className="text-sm text-[#8888a0] mb-1">
                {stakeAmount} credits on{" "}
                <span
                  className="font-semibold"
                  style={{
                    color:
                      selectedVote === "credible" ? "#00d4aa" : "#ff4757",
                  }}
                >
                  {selectedVote === "credible" ? "Credible" : "Not Credible"}
                </span>
              </p>
              <p className="text-xs text-[#55556a]">
                Results will be revealed when the round closes
              </p>
              <button
                onClick={onClose}
                className="mt-6 px-8 py-3 rounded-xl bg-[#1a1a24] border border-[#2a2a3c] text-sm font-medium text-[#e8e8f0] hover:bg-[#222233] transition-all"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
