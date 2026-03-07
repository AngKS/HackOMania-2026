"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  mockRoundResults,
  mockPublishers,
  mockSectors,
  timeAgo,
} from "@/lib/mock-data";
import { CheckCircle2, XCircle, Clock, TrendingUp, Coins } from "lucide-react";

// ── Result Card ──────────────────────────────────────────────────────
function ResultCard({
  result,
}: {
  result: (typeof mockRoundResults)[number];
}) {
  const isUserRound = result.userVote !== null;
  const resultColor =
    result.result === "credible" ? "#00d4aa" : "#ff4757";
  const resultLabel =
    result.result === "credible" ? "Credible" : "Not Credible";

  return (
    <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-4 mb-3 hover:border-[#2a2a3c] transition-colors">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <h3 className="text-sm font-semibold text-[#e8e8f0] leading-snug flex-1">
          {result.articleHeadline}
        </h3>
        <span
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold"
          style={{
            color: resultColor,
            background: `${resultColor}10`,
            border: `1px solid ${resultColor}25`,
          }}
        >
          {result.result === "credible" ? (
            <CheckCircle2 className="w-3 h-3" />
          ) : (
            <XCircle className="w-3 h-3" />
          )}
          {resultLabel}
        </span>
      </div>

      {/* Meta row */}
      <div className="flex items-center gap-2 flex-wrap text-[10px] text-[#55556a] mb-3">
        <span className="px-2 py-0.5 rounded-full bg-[#0a0a0f] border border-[#1e1e2e]">
          {result.sourceName}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-[#0a0a0f] border border-[#1e1e2e]">
          {result.sector}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {timeAgo(result.closedAt)}
        </span>
      </div>

      {/* User's bet info */}
      {isUserRound ? (
        <div
          className={`flex items-center justify-between p-3 rounded-xl ${
            result.isCorrect ? "bg-[#00d4aa]/5" : "bg-[#ff4757]/5"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                result.isCorrect
                  ? "bg-[#00d4aa]/15 text-[#00d4aa]"
                  : "bg-[#ff4757]/15 text-[#ff4757]"
              }`}
            >
              {result.isCorrect ? "W" : "L"}
            </div>
            <div>
              <p className="text-xs text-[#8888a0]">
                Your vote:{" "}
                <span
                  className="font-semibold"
                  style={{
                    color:
                      result.userVote === "credible"
                        ? "#00d4aa"
                        : "#ff4757",
                  }}
                >
                  {result.userVote === "credible"
                    ? "Credible"
                    : "Not Credible"}
                </span>
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#55556a]">
              Staked: {result.userStake}
            </p>
            <p
              className="text-sm font-bold"
              style={{
                color: result.isCorrect ? "#00d4aa" : "#ff4757",
              }}
            >
              {result.isCorrect
                ? `+${result.userPayout}`
                : `-${result.userStake}`}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between text-xs text-[#55556a]">
          <span className="flex items-center gap-1">
            <Coins className="w-3 h-3" />
            Pool: {result.totalStaked.toLocaleString()}
          </span>
          <span>
            Split: {result.crediblePct}% / {100 - result.crediblePct}%
          </span>
        </div>
      )}
    </div>
  );
}

// ── Filter Chips ─────────────────────────────────────────────────────
function FilterChips({
  options,
  selected,
  onSelect,
}: {
  options: string[];
  selected: string;
  onSelect: (v: string) => void;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-hide -mx-1 px-1">
      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => onSelect(opt)}
          className={`shrink-0 px-4 py-2 rounded-full text-xs font-medium border transition-all ${
            selected === opt
              ? "bg-[#222233] border-[#3a3a4c] text-[#e8e8f0]"
              : "bg-transparent border-[#1e1e2e] text-[#55556a] hover:border-[#2a2a3c] hover:text-[#8888a0]"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────
export default function ResultsPage() {
  const [publisherFilter, setPublisherFilter] = useState("All");
  const [sectorFilter, setSectorFilter] = useState("All");

  const userResults = mockRoundResults.filter((r) => r.userVote !== null);
  const otherResults = mockRoundResults.filter((r) => r.userVote === null);

  const filteredByPublisher =
    publisherFilter === "All"
      ? mockRoundResults
      : mockRoundResults.filter((r) => r.sourceName === publisherFilter);

  const filteredBySector =
    sectorFilter === "All"
      ? mockRoundResults
      : mockRoundResults.filter((r) => r.sector === sectorFilter);

  return (
    <div className="min-h-screen bg-[#08080c] relative">
      {/* Background accent */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,_rgba(129,140,248,0.03)_0%,_transparent_50%)]" />

      <div className="relative z-10 max-w-lg mx-auto px-5 py-6">
        <h1 className="text-2xl font-bold text-[#e8e8f0] mb-1">Results</h1>
        <p className="text-xs text-[#55556a] mb-6">
          Resolved rounds and outcomes
        </p>

        <Tabs defaultValue="round" className="w-full">
          <TabsList className="w-full bg-[#111118] border border-[#1e1e2e] rounded-full p-1 mb-6 grid grid-cols-3">
            <TabsTrigger
              value="round"
              className="rounded-full text-xs font-medium data-[state=active]:bg-[#222233] data-[state=active]:text-[#e8e8f0] text-[#55556a] transition-all"
            >
              Round
            </TabsTrigger>
            <TabsTrigger
              value="publisher"
              className="rounded-full text-xs font-medium data-[state=active]:bg-[#222233] data-[state=active]:text-[#e8e8f0] text-[#55556a] transition-all"
            >
              Publisher
            </TabsTrigger>
            <TabsTrigger
              value="sector"
              className="rounded-full text-xs font-medium data-[state=active]:bg-[#222233] data-[state=active]:text-[#e8e8f0] text-[#55556a] transition-all"
            >
              Sector
            </TabsTrigger>
          </TabsList>

          {/* ── Round Tab ──────────────────────────────────────── */}
          <TabsContent value="round">
            {userResults.length > 0 && (
              <>
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="w-3.5 h-3.5 text-[#818cf8]" />
                  <h2 className="text-xs font-semibold text-[#8888a0] uppercase tracking-wider">
                    Your Results
                  </h2>
                </div>
                {userResults.map((r) => (
                  <ResultCard key={r.id} result={r} />
                ))}
              </>
            )}

            <div className="flex items-center gap-2 mb-3 mt-6">
              <Clock className="w-3.5 h-3.5 text-[#55556a]" />
              <h2 className="text-xs font-semibold text-[#8888a0] uppercase tracking-wider">
                Other Rounds
              </h2>
            </div>
            {otherResults.map((r) => (
              <ResultCard key={r.id} result={r} />
            ))}
          </TabsContent>

          {/* ── Publisher Tab ──────────────────────────────────── */}
          <TabsContent value="publisher">
            <FilterChips
              options={mockPublishers}
              selected={publisherFilter}
              onSelect={setPublisherFilter}
            />
            {filteredByPublisher.length > 0 ? (
              filteredByPublisher.map((r) => (
                <ResultCard key={r.id} result={r} />
              ))
            ) : (
              <p className="text-sm text-[#55556a] text-center py-8">
                No results for this publisher
              </p>
            )}
          </TabsContent>

          {/* ── Sector Tab ─────────────────────────────────────── */}
          <TabsContent value="sector">
            <FilterChips
              options={mockSectors}
              selected={sectorFilter}
              onSelect={setSectorFilter}
            />
            {filteredBySector.length > 0 ? (
              filteredBySector.map((r) => (
                <ResultCard key={r.id} result={r} />
              ))
            ) : (
              <p className="text-sm text-[#55556a] text-center py-8">
                No results for this sector
              </p>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
