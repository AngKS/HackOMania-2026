"use client";

import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import { useCommentsForArticle } from "@/lib/queries";
import { ArrowUp, Globe, Shield, BarChart3, TrendingUp } from "lucide-react";

const VOTING_HISTORY = [
  { month: "Oct", correct: 12, incorrect: 3 },
  { month: "Nov", correct: 15, incorrect: 5 },
  { month: "Dec", correct: 18, incorrect: 4 },
  { month: "Jan", correct: 14, incorrect: 6 },
  { month: "Feb", correct: 20, incorrect: 3 },
];

const CRED_HISTORY = [
  { month: "Oct", score: 72 },
  { month: "Nov", score: 68 },
  { month: "Dec", score: 75 },
  { month: "Jan", score: 71 },
  { month: "Feb", score: 78 },
  { month: "Mar", score: 82 },
];

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

interface Props {
  articleId: string;
}

export function SourcePanel({ articleId }: Props) {
  const [tab, setTab] = useState<"graph" | "credibility">("graph");
  const { data: comments = [] } = useCommentsForArticle(articleId);

  return (
    <div className="w-full rounded-2xl bg-white border border-[#E7E5E4] p-5 shadow-[0_4px_16px_rgba(41,37,36,0.03)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-bold text-[#292524]">Main Source</h3>
        <div className="flex rounded-full bg-[#F1F1F1] p-0.5">
          <button
            onClick={() => setTab("graph")}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
              tab === "graph"
                ? "bg-white text-[#292524] shadow-sm"
                : "text-[#A8A29E]"
            }`}
          >
            Graph
          </button>
          <button
            onClick={() => setTab("credibility")}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
              tab === "credibility"
                ? "bg-white text-[#292524] shadow-sm"
                : "text-[#A8A29E]"
            }`}
          >
            Credibility
          </button>
        </div>
      </div>

      <div className="h-px bg-[#E7E5E4] mb-4" />

      {tab === "graph" ? (
        <div className="space-y-4">
          {/* Bar chart */}
          <div>
            <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E] mb-3">
              PAST VOTING RESULTS
            </p>
            <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] p-3">
              <div className="flex items-center gap-4 mb-2 text-[10px] text-[#A8A29E]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-sm bg-[#0D9488]" /> Correct
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-sm bg-[#C2724A]" /> Incorrect
                </span>
              </div>
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={VOTING_HISTORY} barGap={2}>
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#A8A29E", fontSize: 10 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#A8A29E", fontSize: 10 }}
                    width={24}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#FFFFFF",
                      border: "1px solid #E7E5E4",
                      borderRadius: "8px",
                      fontSize: "11px",
                      color: "#292524",
                    }}
                    cursor={{ fill: "rgba(0,0,0,0.03)" }}
                  />
                  <Bar dataKey="correct" fill="#0D9488" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="incorrect" fill="#C2724A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="h-px bg-[#E7E5E4]" />

          {/* Comments */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-sm font-semibold text-[#292524]">
                Discussion
              </span>
              <span className="text-xs text-[#A8A29E]">
                {comments.length} comments
              </span>
            </div>
            <div className="space-y-4">
              {comments.slice(0, 3).map((comment) => (
                <div key={comment.comment_id}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-6 h-6 rounded-full bg-[#F1F1F1] flex items-center justify-center text-[10px] font-bold text-[#78716C]">
                      {comment.username[0].toUpperCase()}
                    </div>
                    <span className="text-xs font-semibold text-[#292524]">
                      {comment.username}
                    </span>
                    <span className="text-[10px] text-[#A8A29E]">
                      {timeAgo(comment.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-[#78716C] leading-relaxed ml-8">
                    {comment.content}
                  </p>
                  <div className="flex items-center gap-3 mt-1.5 ml-8">
                    <button className="flex items-center gap-1 text-[10px] text-[#A8A29E] hover:text-[#0D9488] transition-colors">
                      <ArrowUp className="w-3 h-3" />
                      {comment.upvotes}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Credibility score */}
          <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] p-5 text-center">
            <p className="font-credit text-[10px] font-medium tracking-wider text-[#A8A29E] mb-1">
              CREDIBILITY SCORE
            </p>
            <p className="text-5xl font-bold text-[#0D9488]">78%</p>
            <p className="text-xs text-[#A8A29E] mt-1">
              Based on 45 community rounds
            </p>
          </div>

          {/* Area chart */}
          <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] p-3">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-[#A8A29E]" />
              <span className="text-sm font-semibold text-[#292524]">
                Score Over Time
              </span>
            </div>
            <ResponsiveContainer width="100%" height={140}>
              <AreaChart data={CRED_HISTORY}>
                <defs>
                  <linearGradient id="credGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0D9488" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#0D9488" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#A8A29E", fontSize: 10 }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#A8A29E", fontSize: 10 }}
                  width={24}
                />
                <Tooltip
                  contentStyle={{
                    background: "#FFFFFF",
                    border: "1px solid #E7E5E4",
                    borderRadius: "8px",
                    fontSize: "11px",
                    color: "#292524",
                  }}
                  formatter={(value) => [`${value}%`, "Score"]}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#0D9488"
                  strokeWidth={2}
                  fill="url(#credGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Publisher details grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] p-3">
              <Globe className="w-4 h-4 text-[#A8A29E] mb-2" />
              <p className="text-[10px] text-[#A8A29E]">Domain</p>
              <p className="text-sm font-semibold text-[#292524] mt-0.5">
                Hidden
              </p>
            </div>
            <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] p-3">
              <Shield className="w-4 h-4 text-[#A8A29E] mb-2" />
              <p className="text-[10px] text-[#A8A29E]">Sector</p>
              <p className="text-sm font-semibold text-[#292524] mt-0.5">
                News & Media
              </p>
            </div>
            <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] p-3">
              <BarChart3 className="w-4 h-4 text-[#A8A29E] mb-2" />
              <p className="text-[10px] text-[#A8A29E]">Total Rounds</p>
              <p className="text-sm font-semibold text-[#292524] mt-0.5">
                45
              </p>
            </div>
            <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] p-3">
              <TrendingUp className="w-4 h-4 text-[#A8A29E] mb-2" />
              <p className="text-[10px] text-[#A8A29E]">Verdict</p>
              <p className="text-sm font-semibold text-[#0D9488] mt-0.5">
                Generally Credible
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
