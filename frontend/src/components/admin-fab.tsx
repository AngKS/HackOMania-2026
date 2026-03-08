"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Settings,
  X,
  Play,
  Square,
  Clock,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Gavel,
  Shuffle,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { http } from "@/lib/queries/api";

const ADMIN_KEY = "truthstake-admin-dev-key";

type RoundOverview = {
  round: {
    round_id: string;
    article_id: string;
    status: string;
    opens_at: string;
    closes_at: string;
    total_credits_staked: number;
    credible_credits: number;
    not_credible_credits: number;
  };
  odds: any;
  article_headline: string | null;
  time_remaining_seconds: number;
};

type RoundHistoryItem = {
  round_id: string;
  article_id: string;
  status: string;
  result: string | null;
  total_credits_staked: number;
  opens_at: string;
  closes_at: string;
  vote_count: number;
};

type Toast = {
  id: number;
  type: "success" | "error";
  message: string;
};

function adminHeaders() {
  return { "X-Admin-Key": ADMIN_KEY };
}

const ADMIN_TIMEOUT = 30_000;

export function AdminFab() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"current" | "create" | "history">("current");

  // Current rounds (plural)
  const [activeRounds, setActiveRounds] = useState<RoundOverview[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [loadingCurrent, setLoadingCurrent] = useState(false);
  const [noActiveRounds, setNoActiveRounds] = useState(false);

  // History
  const [history, setHistory] = useState<RoundHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Batch create
  const [articleCount, setArticleCount] = useState("30");
  const [durationMinutes, setDurationMinutes] = useState("180");
  const [totalArticles, setTotalArticles] = useState<number | null>(null);
  const [loadingArticleCount, setLoadingArticleCount] = useState(false);

  // Duration adjust
  const [extendMinutes, setExtendMinutes] = useState("30");

  // Loading
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((type: "success" | "error", message: string) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  // ── Fetchers ──

  const fetchCurrentRounds = useCallback(async () => {
    setLoadingCurrent(true);
    setNoActiveRounds(false);
    try {
      const res = await http.get("/admin/rounds/current", { headers: adminHeaders(), timeout: ADMIN_TIMEOUT });
      setActiveRounds(res.data.rounds ?? []);
      setActiveCount(res.data.active_count ?? 0);
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setActiveRounds([]);
        setActiveCount(0);
        setNoActiveRounds(true);
      } else {
        addToast("error", `Failed to fetch: ${err?.response?.data?.detail ?? err.message}`);
      }
    } finally {
      setLoadingCurrent(false);
    }
  }, [addToast]);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await http.get("/admin/rounds/history", {
        headers: adminHeaders(),
        timeout: ADMIN_TIMEOUT,
        params: { limit: 15 },
      });
      setHistory(res.data);
    } catch (err: any) {
      addToast("error", `Failed to fetch history: ${err?.response?.data?.detail ?? err.message}`);
    } finally {
      setLoadingHistory(false);
    }
  }, [addToast]);

  const fetchArticleCount = useCallback(async () => {
    setLoadingArticleCount(true);
    try {
      const res = await http.get("/articles");
      setTotalArticles((res.data ?? []).length);
    } catch {
      setTotalArticles(null);
    } finally {
      setLoadingArticleCount(false);
    }
  }, []);

  // Auto-fetch on tab switch
  useEffect(() => {
    if (!open) return;
    if (tab === "current") fetchCurrentRounds();
    if (tab === "history") fetchHistory();
    if (tab === "create") fetchArticleCount();
  }, [open, tab, fetchCurrentRounds, fetchHistory, fetchArticleCount]);

  // ── Actions ──

  const batchCreate = async () => {
    const count = parseInt(articleCount) || 30;
    const duration = parseInt(durationMinutes) || 180;
    setActionLoading("batch");
    try {
      const res = await http.post(
        "/admin/rounds/batch",
        { count, duration_minutes: duration },
        { headers: adminHeaders(), timeout: ADMIN_TIMEOUT }
      );
      const d = res.data;
      addToast(
        "success",
        `Created ${d.created_count}/${d.requested_count} rounds (${d.duration_minutes}m each)`
      );
      if (d.errors?.length > 0) {
        addToast("error", `${d.errors.length} articles failed`);
      }
      setTab("current");
      // Brief delay to let ClickHouse merge the inserts
      await new Promise((r) => setTimeout(r, 1500));
      fetchCurrentRounds();
    } catch (err: any) {
      addToast("error", err?.response?.data?.detail ?? "Failed to create rounds");
    } finally {
      setActionLoading(null);
    }
  };

  const forceClose = async (roundId: string) => {
    setActionLoading("close");
    try {
      await http.post(`/admin/rounds/${roundId}/close`, {}, { headers: adminHeaders(), timeout: ADMIN_TIMEOUT });
      addToast("success", "Round closed");
      fetchCurrentRounds();
    } catch (err: any) {
      addToast("error", err?.response?.data?.detail ?? "Failed to close");
    } finally {
      setActionLoading(null);
    }
  };

  const forceSettle = async (roundId: string) => {
    setActionLoading("settle");
    try {
      await http.post(`/admin/rounds/${roundId}/settle`, {}, { headers: adminHeaders(), timeout: ADMIN_TIMEOUT });
      addToast("success", "Round settled");
      fetchCurrentRounds();
    } catch (err: any) {
      addToast("error", err?.response?.data?.detail ?? "Failed to settle");
    } finally {
      setActionLoading(null);
    }
  };

  const closeAll = async () => {
    setActionLoading("closeAll");
    try {
      const res = await http.post("/admin/rounds/close-all", {}, { headers: adminHeaders(), timeout: ADMIN_TIMEOUT });
      addToast("success", `Closed ${res.data.closed_count} rounds`);
      fetchCurrentRounds();
    } catch (err: any) {
      addToast("error", err?.response?.data?.detail ?? "Failed to close all");
    } finally {
      setActionLoading(null);
    }
  };

  const settleAll = async () => {
    setActionLoading("settleAll");
    try {
      const res = await http.post("/admin/rounds/settle-all", {}, { headers: adminHeaders(), timeout: ADMIN_TIMEOUT });
      addToast("success", `Settled ${res.data.settled_count} rounds`);
      fetchCurrentRounds();
      fetchHistory();
    } catch (err: any) {
      addToast("error", err?.response?.data?.detail ?? "Failed to settle all");
    } finally {
      setActionLoading(null);
    }
  };

  const extendDuration = async (roundId: string) => {
    const mins = parseInt(extendMinutes);
    if (!mins || mins === 0) return;
    setActionLoading("extend");
    try {
      await http.patch(
        `/admin/rounds/${roundId}/duration`,
        { extend_minutes: mins },
        { headers: adminHeaders(), timeout: ADMIN_TIMEOUT }
      );
      addToast("success", `Duration adjusted by ${mins}m`);
      fetchCurrentRounds();
    } catch (err: any) {
      addToast("error", err?.response?.data?.detail ?? "Failed to update");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <>
      {/* Toasts */}
      <div className="fixed bottom-20 right-4 z-[60] space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium shadow-lg animate-slide-up max-w-[280px]",
              t.type === "success" ? "bg-[#0D9488] text-white" : "bg-[#DC2626] text-white"
            )}
          >
            {t.type === "success" ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            {t.message}
          </div>
        ))}
      </div>

      {/* FAB */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-[#292524] text-white shadow-lg hover:bg-[#1C1917] transition-colors"
          title="Admin Panel"
        >
          <Settings className="h-5 w-5" />
        </button>
      )}

      {/* Panel */}
      {open && (
        <div className="fixed bottom-6 right-6 z-50 w-[400px] max-h-[560px] flex flex-col rounded-2xl border border-[#E7E5E4] bg-white shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E7E5E4] bg-[#292524] text-white shrink-0">
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-[#C2724A]" />
              <span className="text-sm font-bold">Admin Panel</span>
              {activeCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#0D9488]/20 text-[10px] font-bold text-[#0D9488]">
                  {activeCount} active
                </span>
              )}
            </div>
            <button
              onClick={() => setOpen(false)}
              className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-white/10 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-[#E7E5E4] shrink-0">
            {(
              [
                { key: "current" as const, label: "Active Rounds" },
                { key: "create" as const, label: "Open Window" },
                { key: "history" as const, label: "History" },
              ]
            ).map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cn(
                  "flex-1 py-2 text-[11px] font-semibold transition-colors",
                  tab === key
                    ? "text-[#C2724A] border-b-2 border-[#C2724A] bg-[#FAFAF9]"
                    : "text-[#A8A29E] hover:text-[#78716C]"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4">
            {/* ── ACTIVE ROUNDS TAB ── */}
            {tab === "current" && (
              <div className="space-y-3">
                {loadingCurrent ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-[#A8A29E]" />
                  </div>
                ) : noActiveRounds || activeRounds.length === 0 ? (
                  <div className="text-center py-6">
                    <p className="text-sm text-[#78716C]">No active rounds</p>
                    <button
                      onClick={() => setTab("create")}
                      className="mt-2 text-xs font-semibold text-[#C2724A] hover:underline"
                    >
                      Open a staking window
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Summary bar */}
                    <div className="flex items-center justify-between rounded-lg bg-[#FAFAF9] border border-[#E7E5E4] px-3 py-2">
                      <span className="text-[11px] font-semibold text-[#292524]">
                        {activeCount} active round{activeCount !== 1 ? "s" : ""}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={closeAll}
                          disabled={!!actionLoading}
                          className="h-6 px-2 rounded bg-[#DC2626]/10 text-[#DC2626] text-[10px] font-semibold hover:bg-[#DC2626]/20 disabled:opacity-50 transition-colors flex items-center gap-1"
                        >
                          {actionLoading === "closeAll" ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Square className="h-2.5 w-2.5" />}
                          Close All
                        </button>
                        <button
                          onClick={settleAll}
                          disabled={!!actionLoading}
                          className="h-6 px-2 rounded bg-[#0D9488]/10 text-[#0D9488] text-[10px] font-semibold hover:bg-[#0D9488]/20 disabled:opacity-50 transition-colors flex items-center gap-1"
                        >
                          {actionLoading === "settleAll" ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Gavel className="h-2.5 w-2.5" />}
                          Settle All
                        </button>
                        <button
                          onClick={fetchCurrentRounds}
                          className="h-6 px-2 rounded bg-[#F5F5F4] text-[#78716C] text-[10px] font-semibold hover:bg-[#E7E5E4] transition-colors"
                        >
                          <RefreshCw className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    </div>

                    {/* Duration adjust (applies to selected) */}
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold text-[#78716C] uppercase tracking-wider">
                        Adjust Duration (per round)
                      </p>
                      <div className="flex gap-1.5">
                        {[-30, -15, -3, 3, 5, 15, 30, 60].map((mins) => (
                          <button
                            key={mins}
                            onClick={() => setExtendMinutes(String(mins))}
                            className={cn(
                              "flex-1 h-6 rounded text-[10px] font-mono font-medium transition-colors",
                              extendMinutes === String(mins)
                                ? "bg-[#B8935A]/15 text-[#B8935A] border border-[#B8935A]/30"
                                : "bg-[#F5F5F4] text-[#78716C] hover:bg-[#E7E5E4]"
                            )}
                          >
                            {mins > 0 ? `+${mins}` : mins}m
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Round list */}
                    <div className="space-y-1.5 max-h-[250px] overflow-y-auto">
                      {activeRounds.map((r) => {
                        const remaining = Math.max(r.time_remaining_seconds, 0);
                        const mins = Math.floor(remaining / 60);
                        const secs = Math.floor(remaining % 60);
                        return (
                          <div
                            key={r.round.round_id}
                            className="rounded-lg border border-[#E7E5E4] bg-[#FAFAF9] px-3 py-2 space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <p className="text-[11px] font-semibold text-[#292524] leading-snug line-clamp-1 flex-1 mr-2">
                                {r.article_headline ?? r.round.round_id.slice(0, 8)}
                              </p>
                              <span className="text-[10px] font-mono font-bold text-[#C2724A] shrink-0">
                                {mins}m {secs}s
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-[9px] text-[#A8A29E]">
                              <span>{r.round.total_credits_staked} staked</span>
                              <span className="text-[#0D9488]">{r.round.credible_credits} cred</span>
                              <span className="text-[#C2724A]">{r.round.not_credible_credits} not</span>
                              <div className="ml-auto flex gap-1">
                                <button
                                  onClick={() => extendDuration(r.round.round_id)}
                                  disabled={!!actionLoading}
                                  className="h-5 px-1.5 rounded bg-[#B8935A]/10 text-[#B8935A] text-[9px] font-semibold hover:bg-[#B8935A]/20 disabled:opacity-50"
                                  title={`Extend ${extendMinutes}m`}
                                >
                                  <Clock className="h-2.5 w-2.5" />
                                </button>
                                <button
                                  onClick={() => forceClose(r.round.round_id)}
                                  disabled={!!actionLoading}
                                  className="h-5 px-1.5 rounded bg-[#DC2626]/10 text-[#DC2626] text-[9px] font-semibold hover:bg-[#DC2626]/20 disabled:opacity-50"
                                >
                                  <Square className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ── OPEN STAKING WINDOW TAB ── */}
            {tab === "create" && (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#FAFAF9] border border-[#E7E5E4] p-3 space-y-1">
                  <p className="text-[11px] font-semibold text-[#292524]">
                    Open Staking Window
                  </p>
                  <p className="text-[10px] text-[#78716C]">
                    Randomly select articles from the pool and open a round for each one.
                    {totalArticles != null && (
                      <span className="font-semibold text-[#292524]"> {totalArticles} articles available.</span>
                    )}
                  </p>
                </div>

                {/* Article count */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold text-[#78716C] uppercase tracking-wider">
                      Number of Articles
                    </p>
                    <span className="text-[12px] font-mono font-bold text-[#292524]">
                      {articleCount}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max={Math.min(totalArticles ?? 100, 100)}
                    value={articleCount}
                    onChange={(e) => setArticleCount(e.target.value)}
                    className="w-full h-1.5 rounded-full appearance-none bg-[#E7E5E4] accent-[#C2724A] cursor-pointer"
                  />
                  <div className="flex gap-1.5">
                    {[5, 10, 20, 30, 50].map((n) => (
                      <button
                        key={n}
                        onClick={() => setArticleCount(String(n))}
                        className={cn(
                          "flex-1 h-7 rounded-lg text-[11px] font-mono font-medium transition-colors",
                          articleCount === String(n)
                            ? "bg-[#C2724A]/15 text-[#C2724A] border border-[#C2724A]/30"
                            : "bg-[#F5F5F4] text-[#78716C] hover:bg-[#E7E5E4]"
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Round duration */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold text-[#78716C] uppercase tracking-wider">
                      Round Duration
                    </p>
                    <span className="text-[12px] font-mono font-bold text-[#292524]">
                      {durationMinutes}m ({Math.round(parseInt(durationMinutes || "0") / 60 * 10) / 10}h)
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    {[
                      { label: "3m", value: "3" },
                      { label: "5m", value: "5" },
                      { label: "30m", value: "30" },
                      { label: "1h", value: "60" },
                      { label: "3h", value: "180" },
                      { label: "6h", value: "360" },
                      { label: "12h", value: "720" },
                      { label: "24h", value: "1440" },
                    ].map(({ label, value }) => (
                      <button
                        key={value}
                        onClick={() => setDurationMinutes(value)}
                        className={cn(
                          "flex-1 h-7 rounded-lg text-[11px] font-medium transition-colors",
                          durationMinutes === value
                            ? "bg-[#C2724A]/15 text-[#C2724A] border border-[#C2724A]/30"
                            : "bg-[#F5F5F4] text-[#78716C] hover:bg-[#E7E5E4]"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Summary & create */}
                <div className="rounded-lg bg-[#292524] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-white/50">Articles to open</span>
                    <span className="font-mono font-bold text-white">{articleCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-white/50">Duration per round</span>
                    <span className="font-mono font-bold text-white">{durationMinutes}m</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-white/50">Selection</span>
                    <span className="font-mono font-bold text-[#C2724A]">Random</span>
                  </div>
                </div>

                <button
                  onClick={batchCreate}
                  disabled={actionLoading === "batch"}
                  className="w-full h-10 rounded-xl bg-[#C2724A] text-white text-[13px] font-bold hover:bg-[#A85D3A] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {actionLoading === "batch" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Zap className="h-4 w-4" />
                  )}
                  Open Staking Window ({articleCount} articles)
                </button>
              </div>
            )}

            {/* ── HISTORY TAB ── */}
            {tab === "history" && (
              <div className="space-y-2">
                {loadingHistory ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-[#A8A29E]" />
                  </div>
                ) : history.length === 0 ? (
                  <p className="text-center text-sm text-[#A8A29E] py-6">No rounds yet</p>
                ) : (
                  history.map((r) => (
                    <div
                      key={r.round_id}
                      className="rounded-lg border border-[#E7E5E4] bg-[#FAFAF9] px-3 py-2 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono text-[#A8A29E]">
                          {r.round_id.slice(0, 8)}...
                        </span>
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[9px] font-bold uppercase",
                            r.status === "open"
                              ? "bg-[#0D9488]/15 text-[#0D9488]"
                              : r.status === "closed"
                              ? "bg-[#B8935A]/15 text-[#B8935A]"
                              : "bg-[#78716C]/15 text-[#78716C]"
                          )}
                        >
                          {r.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] text-[#78716C]">
                        <span>{r.total_credits_staked.toLocaleString()} credits</span>
                        <span>{r.vote_count} votes</span>
                        {r.result && (
                          <span
                            className={cn(
                              "font-semibold",
                              r.result === "credible" ? "text-[#0D9488]" : "text-[#C2724A]"
                            )}
                          >
                            {r.result}
                          </span>
                        )}
                      </div>
                      <div className="text-[9px] text-[#A8A29E]">
                        {new Date(r.opens_at).toLocaleString()} — {new Date(r.closes_at).toLocaleString()}
                      </div>
                      {r.status !== "settled" && (
                        <div className="flex gap-1.5 pt-0.5">
                          {r.status === "open" && (
                            <button
                              onClick={() => forceClose(r.round_id)}
                              disabled={!!actionLoading}
                              className="h-5 px-2 rounded bg-[#DC2626]/10 text-[#DC2626] text-[9px] font-semibold hover:bg-[#DC2626]/20 disabled:opacity-50"
                            >
                              Close
                            </button>
                          )}
                          {r.status === "closed" && (
                            <button
                              onClick={() => forceSettle(r.round_id)}
                              disabled={!!actionLoading}
                              className="h-5 px-2 rounded bg-[#0D9488]/10 text-[#0D9488] text-[9px] font-semibold hover:bg-[#0D9488]/20 disabled:opacity-50"
                            >
                              Settle
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
