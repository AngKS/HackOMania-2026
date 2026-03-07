"use client";

import { useState, useEffect } from "react";
import { SourceDiagram } from "@/components/vote/source-diagram";
import { SourcePanel } from "@/components/vote/source-panel";
import { VotePanel } from "@/components/vote/vote-panel";
import { mockCurrentArticle, mockCurrentRound } from "@/lib/mock-data";

function useCountdown(targetDate: Date) {
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    function update() {
      const diff = targetDate.getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft("Closed");
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTimeLeft(`${h}h ${m}m ${s}s`);
    }
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  return timeLeft;
}

export default function VotePage() {
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [showVotePanel, setShowVotePanel] = useState(false);
  const countdown = useCountdown(mockCurrentRound.closesAt);

  function handleSelectSource(id: string) {
    setSelectedSource((prev) => (prev === id ? null : id));
  }

  return (
    <div className="min-h-screen bg-[#08080c] relative overflow-hidden">
      {/* Atmospheric background gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,_rgba(0,212,170,0.04)_0%,_transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_80%,_rgba(129,140,248,0.03)_0%,_transparent_50%)]" />

      {/* Article header */}
      <header className="relative z-10 px-5 pt-6 pb-2 max-w-lg mx-auto">
        <p className="text-[10px] text-[#55556a] uppercase tracking-[0.15em] font-medium mb-2">
          Evaluating Article
        </p>
        <h1 className="text-base font-bold text-[#e8e8f0] leading-snug">
          {mockCurrentArticle.headline}
        </h1>
        <div className="flex items-center gap-2.5 mt-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#111118] border border-[#1e1e2e] text-[10px] text-[#8888a0]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00d4aa] animate-pulse" />
            {countdown}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#111118] border border-[#1e1e2e] text-[10px] text-[#8888a0]">
            Pool: {mockCurrentRound.totalCreditsStaked.toLocaleString()}
          </span>
        </div>
      </header>

      {/* Source diagram */}
      <div className="relative z-10 mt-2">
        <SourceDiagram
          selectedSource={selectedSource}
          onSelectSource={handleSelectSource}
          onVoteClick={() => setShowVotePanel(true)}
        />
      </div>

      {/* Source details panel — slides in when a source is selected */}
      <div
        className={`relative z-10 transition-all duration-500 ease-out ${
          selectedSource
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-6 pointer-events-none"
        }`}
      >
        {selectedSource && <SourcePanel sourceId={selectedSource} />}
      </div>

      {/* Vote bottom sheet */}
      <VotePanel
        isOpen={showVotePanel}
        onClose={() => setShowVotePanel(false)}
      />
    </div>
  );
}
