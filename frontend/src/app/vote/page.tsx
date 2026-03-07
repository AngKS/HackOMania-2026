"use client";

import { useState, useEffect } from "react";
import { Coins } from "lucide-react";
import { SourceDiagram } from "@/components/vote/source-diagram";
import { SourcePanel } from "@/components/vote/source-panel";
import { VotePanel } from "@/components/vote/vote-panel";
import { ARTICLES, ROUNDS } from "@/lib/data/fake";
import { TOPIC_LABELS } from "@/lib/schemas";
import { useUser } from "@/lib/user-context";

const article = ARTICLES[0];
const round = ROUNDS[0];

function useCountdown(targetDate: string) {
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    function update() {
      const diff = new Date(targetDate).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft("Closed");
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      setTimeLeft(`${h}h ${m}m remaining`);
    }
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  return timeLeft;
}

export default function VotePage() {
  const { user } = useUser();
  const countdown = useCountdown(round.closes_at);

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
            {user.credits.toLocaleString()}
          </span>
        </div>
      </header>

      {/* Timer Bar */}
      <div className="flex items-center justify-between px-6 py-2.5">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0D9488]/20">
          <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
          <span className="font-credit text-[11px] font-semibold text-[#0D9488]">
            Market Open
          </span>
        </div>
        <span className="font-credit text-xs text-[#A8A29E]">{countdown}</span>
      </div>

      {/* Content */}
      <div className="px-6 py-4 space-y-5 pb-24">
        {/* Article Header */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-md bg-[#C2724A]/10 font-credit text-[11px] font-semibold text-[#C2724A]">
              {TOPIC_LABELS[article.topic]}
            </span>
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0D9488]/20">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
              <span className="font-credit text-[11px] font-semibold text-[#0D9488]">
                Open
              </span>
            </span>
          </div>
          <h1 className="text-xl font-bold text-[#292524] leading-snug tracking-tight">
            {article.headline}
          </h1>
          <div className="flex items-center gap-1.5 text-[#A8A29E]">
            <Coins className="w-3.5 h-3.5" />
            <span className="font-credit text-xs">
              Pool: {round.total_credits_staked.toLocaleString()} credits
            </span>
          </div>
        </div>

        {/* Source Diagram */}
        <SourceDiagram />

        {/* Source Panel */}
        <SourcePanel articleId={article.article_id} />

        {/* Vote Panel */}
        <VotePanel round={round} />
      </div>
    </div>
  );
}
