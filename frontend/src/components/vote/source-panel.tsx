"use client";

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  mockSourceHistories,
  mockCredibilityHistories,
  sourceMetaMap,
  mockComments,
  timeAgo,
} from "@/lib/mock-data";
import { ArrowUp, MessageSquare, Reply, TrendingUp, Globe, Shield, BarChart3 } from "lucide-react";

interface Props {
  sourceId: string;
}

export function SourcePanel({ sourceId }: Props) {
  const history = mockSourceHistories[sourceId] ?? [];
  const credHistory = mockCredibilityHistories[sourceId] ?? [];
  const meta = sourceMetaMap[sourceId];

  if (!meta) return null;

  return (
    <div className="w-full max-w-lg mx-auto px-4 pb-8">
      {/* Source name badge */}
      <div className="flex items-center gap-2 mb-5">
        <div className="w-2 h-2 rounded-full bg-[#818cf8]" />
        <span className="text-sm font-semibold text-[#e8e8f0]">{meta.name}</span>
        <span className="text-xs text-[#55556a]">{meta.domain}</span>
      </div>

      {/* Pill tabs */}
      <Tabs defaultValue="graph" className="w-full">
        <TabsList className="w-fit mx-auto bg-[#111118] border border-[#1e1e2e] rounded-full p-1 mb-5">
          <TabsTrigger
            value="graph"
            className="rounded-full px-5 py-1.5 text-xs font-medium data-[state=active]:bg-[#222233] data-[state=active]:text-[#e8e8f0] text-[#8888a0] transition-all"
          >
            Graph
          </TabsTrigger>
          <TabsTrigger
            value="credibility"
            className="rounded-full px-5 py-1.5 text-xs font-medium data-[state=active]:bg-[#222233] data-[state=active]:text-[#e8e8f0] text-[#8888a0] transition-all"
          >
            Credibility
          </TabsTrigger>
        </TabsList>

        {/* ── Graph Tab ─────────────────────────────────────────── */}
        <TabsContent value="graph" className="space-y-6">
          {/* Past results chart */}
          <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-4 h-4 text-[#8888a0]" />
              <h3 className="text-sm font-semibold text-[#e8e8f0]">
                Community Voting History
              </h3>
            </div>
            <div className="flex items-center gap-4 mb-3 text-xs text-[#8888a0]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#00d4aa]" /> Correct
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#ff4757]" /> Incorrect
              </span>
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={history} barGap={2}>
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#55556a", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#55556a", fontSize: 11 }}
                  width={28}
                />
                <Tooltip
                  contentStyle={{
                    background: "#1a1a24",
                    border: "1px solid #2a2a3c",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#e8e8f0",
                  }}
                  cursor={{ fill: "rgba(255,255,255,0.03)" }}
                />
                <Bar dataKey="correct" fill="#00d4aa" radius={[4, 4, 0, 0]} />
                <Bar dataKey="incorrect" fill="#ff4757" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Comments section */}
          <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-4">
              <MessageSquare className="w-4 h-4 text-[#8888a0]" />
              <h3 className="text-sm font-semibold text-[#e8e8f0]">
                Discussion
              </h3>
              <span className="text-xs text-[#55556a]">
                {mockComments.length} comments
              </span>
            </div>

            <div className="space-y-4">
              {mockComments.map((comment) => (
                <div key={comment.id}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-6 h-6 rounded-full bg-[#222233] flex items-center justify-center text-[10px] font-bold text-[#8888a0]">
                      {comment.username[0].toUpperCase()}
                    </div>
                    <span className="text-xs font-semibold text-[#e8e8f0]">
                      {comment.username}
                    </span>
                    <span className="text-[10px] text-[#44445a]">
                      {timeAgo(comment.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#8888a0] leading-relaxed ml-8">
                    {comment.content}
                  </p>
                  <div className="flex items-center gap-3 mt-1.5 ml-8">
                    <button className="flex items-center gap-1 text-[10px] text-[#55556a] hover:text-[#00d4aa] transition-colors">
                      <ArrowUp className="w-3 h-3" />
                      {comment.upvotes}
                    </button>
                    <button className="flex items-center gap-1 text-[10px] text-[#55556a] hover:text-[#818cf8] transition-colors">
                      <Reply className="w-3 h-3" />
                      Reply
                    </button>
                  </div>

                  {/* Replies */}
                  {comment.replies.map((reply) => (
                    <div
                      key={reply.id}
                      className="ml-8 mt-3 pl-3 border-l-2 border-[#1e1e2e]"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-5 h-5 rounded-full bg-[#222233] flex items-center justify-center text-[9px] font-bold text-[#8888a0]">
                          {reply.username[0].toUpperCase()}
                        </div>
                        <span className="text-xs font-semibold text-[#e8e8f0]">
                          {reply.username}
                        </span>
                        <span className="text-[10px] text-[#44445a]">
                          {timeAgo(reply.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[#8888a0] leading-relaxed ml-7">
                        {reply.content}
                      </p>
                      <div className="flex items-center gap-3 mt-1 ml-7">
                        <button className="flex items-center gap-1 text-[10px] text-[#55556a] hover:text-[#00d4aa] transition-colors">
                          <ArrowUp className="w-3 h-3" />
                          {reply.upvotes}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* ── Credibility Tab ───────────────────────────────────── */}
        <TabsContent value="credibility" className="space-y-4">
          {/* Credibility score headline */}
          <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-5 text-center">
            <p className="text-xs text-[#8888a0] uppercase tracking-wider mb-1">
              Credibility Score
            </p>
            <p
              className="text-5xl font-bold"
              style={{
                color:
                  meta.credibilityPct >= 70
                    ? "#00d4aa"
                    : meta.credibilityPct >= 40
                    ? "#f59e0b"
                    : "#ff4757",
              }}
            >
              {meta.credibilityPct}%
            </p>
            <p className="text-xs text-[#55556a] mt-1">
              Based on {meta.totalRounds} community rounds
            </p>
          </div>

          {/* Credibility over time */}
          <div className="bg-[#111118] border border-[#1e1e2e] rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-4 h-4 text-[#8888a0]" />
              <h3 className="text-sm font-semibold text-[#e8e8f0]">
                Score Over Time
              </h3>
            </div>
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={credHistory}>
                <defs>
                  <linearGradient id="credGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00d4aa" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#00d4aa" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#55556a", fontSize: 11 }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#55556a", fontSize: 11 }}
                  width={28}
                />
                <Tooltip
                  contentStyle={{
                    background: "#1a1a24",
                    border: "1px solid #2a2a3c",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#e8e8f0",
                  }}
                  formatter={(value) => [`${value}%`, "Score"]}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#00d4aa"
                  strokeWidth={2}
                  fill="url(#credGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Publisher details grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#111118] border border-[#1e1e2e] rounded-xl p-4">
              <Globe className="w-4 h-4 text-[#55556a] mb-2" />
              <p className="text-xs text-[#8888a0]">Domain</p>
              <p className="text-sm font-semibold text-[#e8e8f0] mt-0.5">
                {meta.domain}
              </p>
            </div>
            <div className="bg-[#111118] border border-[#1e1e2e] rounded-xl p-4">
              <Shield className="w-4 h-4 text-[#55556a] mb-2" />
              <p className="text-xs text-[#8888a0]">Sector</p>
              <p className="text-sm font-semibold text-[#e8e8f0] mt-0.5">
                {meta.sector}
              </p>
            </div>
            <div className="bg-[#111118] border border-[#1e1e2e] rounded-xl p-4">
              <BarChart3 className="w-4 h-4 text-[#55556a] mb-2" />
              <p className="text-xs text-[#8888a0]">Total Rounds</p>
              <p className="text-sm font-semibold text-[#e8e8f0] mt-0.5">
                {meta.totalRounds}
              </p>
            </div>
            <div className="bg-[#111118] border border-[#1e1e2e] rounded-xl p-4">
              <TrendingUp className="w-4 h-4 text-[#55556a] mb-2" />
              <p className="text-xs text-[#8888a0]">Verdict</p>
              <p
                className="text-sm font-semibold mt-0.5"
                style={{ color: meta.isCredible ? "#00d4aa" : "#ff4757" }}
              >
                {meta.isCredible ? "Generally Credible" : "Low Credibility"}
              </p>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
